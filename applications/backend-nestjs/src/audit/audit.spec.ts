import { HttpException } from '@nestjs/common';
import { describe, expect, it, vi } from 'vitest';
import type { EntityManager } from 'typeorm';
import type { Response } from 'express';
import { literalContains } from '../database/utils/literal-like.js';
import type { DatabaseService } from '../database/services/database.service.js';
import {
  productSnapshot,
  textChanges,
} from '../catalog/utils/catalog-audit.js';
import type { Product } from '../catalog/entities/catalog-records.js';
import { canViewAuditLogs, setAuditActor } from './audit-access.js';
import type { AuditRequest } from './audit-access.js';
import { InvalidAuditQuery, parseAuditQuery } from './audit-query.js';
import { AuditWriter, browserFamily, safeFailure } from './audit-writer.js';
import { allowedSnapshot } from './audit-snapshot.js';

const userId = 'e92fdfc2-7811-4776-9518-242d17ce5179';
const product = {
  id: userId,
  categoryId: userId,
  price: '12.00',
  status: 'ACTIVE',
  name: 'secret name',
  sku: 'secret sku',
  description: 'secret description',
  createdAt: new Date(),
  updatedAt: new Date(),
} satisfies Product;

describe('audit safety', () => {
  it('projects only approved fields, browser families and error codes', () => {
    expect(productSnapshot(product)).toEqual({
      categoryId: userId,
      price: '12.00',
      status: 'ACTIVE',
    });
    expect(
      textChanges(product, { ...product, name: 'different secret' }),
    ).toEqual(['name']);
    expect(
      allowedSnapshot('PRODUCT', {
        status: 'ACTIVE',
        price: 'secret',
        password: 'secret',
      }),
    ).toEqual({ status: 'ACTIVE' });
    expect(allowedSnapshot('SESSION', { refreshToken: 'secret' })).toBeNull();
    expect(browserFamily('Chrome/1 secret')).toBe('Chrome');
    expect(safeFailure(new HttpException('secret detail', 400))).toBe(
      'INVALID_REQUEST',
    );
    expect(safeFailure(new Error('secret driver message'))).toBe(
      'OPERATION_FAILED',
    );
  });

  it('fails closed unless a verified account matches the configured reader list', () => {
    vi.stubEnv('AUDIT_READER_EMAILS', '');
    try {
      expect(canViewAuditLogs('admin@example.test')).toBe(false);
      vi.stubEnv(
        'AUDIT_READER_EMAILS',
        ' Admin@example.test , other@example.test ',
      );
      expect(canViewAuditLogs('admin@example.test')).toBe(true);
      expect(canViewAuditLogs('not-admin@example.test')).toBe(false);
    } finally {
      vi.unstubAllEnvs();
    }
  });

  it('validates bounds and times, and treats wildcard input as literal', () => {
    expect(parseAuditQuery({})).toMatchObject({ page: 1, pageSize: 10 });
    expect(
      parseAuditQuery({ q: ' abc ', page: '2', from: '2026-12-01T00:00:00Z' }),
    ).toMatchObject({
      q: 'abc',
      page: 2,
      from: new Date('2026-12-01T00:00:00Z'),
    });
    for (const input of [
      { pageSize: '51' },
      { page: '0' },
      { status: ['SUCCESS'] },
      { userId: 'email@example.com' },
      { from: '2026-02-29T00:00:00Z' },
      { from: '2026-12-02T00:00:00Z', to: '2026-12-01T00:00:00Z' },
    ]) {
      expect(() => parseAuditQuery(input)).toThrow(InvalidAuditQuery);
    }
    expect(literalContains('a%_!')).toBe('%a!%!_!!%');
  });

  it('writes only through the supplied manager and tracks the same request on rejection', async () => {
    const success = vi
      .fn()
      .mockRejectedValue(new Error('hidden db driver details'));
    const failure = vi.fn().mockResolvedValue({});
    const database = {
      data: { getRepository: () => ({ insert: failure }) },
    } as unknown as DatabaseService;
    const manager = {
      queryRunner: { isTransactionActive: true },
      getRepository: () => ({ insert: success }),
    } as unknown as EntityManager;
    const writer = new AuditWriter(database);
    const request = {
      get: () => 'Chrome/1 private marker',
    } as unknown as AuditRequest;
    setAuditActor(request, userId);
    const setHeader = vi.fn();
    const response = { setHeader } as unknown as Response;

    await expect(
      writer.attempt(
        request,
        response,
        {
          action: 'UPDATE',
          eventName: 'UpdateProduct',
          module: 'CATALOG',
          resourceType: 'PRODUCT',
          resourceId: userId,
        },
        () => writer.success(manager, { oldValues: { price: '1.00' } }),
      ),
    ).rejects.toThrow('hidden db driver details');
    expect(success).toHaveBeenCalledOnce();
    const requestId = setHeader.mock.calls[0][1];
    expect(failure).toHaveBeenCalledWith(
      expect.objectContaining({
        requestId,
        userId,
        resourceId: userId,
        status: 'FAILURE',
        errorMessage: 'OPERATION_FAILED',
        ipAddress: null,
        userAgent: 'Chrome',
        oldValues: null,
        newValues: null,
      }),
    );
    expect(JSON.stringify(failure.mock.calls)).not.toContain('private marker');
  });

  it('keeps concurrent requests separate and does not write success outside a transaction', async () => {
    const insert = vi.fn().mockResolvedValue({});
    const writeFailure = vi.fn().mockResolvedValue({});
    const database = {
      data: { getRepository: () => ({ insert: writeFailure }) },
    } as unknown as DatabaseService;
    const writer = new AuditWriter(database);
    const tx = {
      queryRunner: { isTransactionActive: true },
      getRepository: () => ({ insert }),
    } as unknown as EntityManager;
    const response = () => ({ setHeader: vi.fn() }) as unknown as Response;
    const request = () => ({ get: () => undefined }) as unknown as AuditRequest;
    const event = {
      action: 'UPDATE',
      module: 'CATALOG',
      eventName: 'UpdateProduct',
      resourceType: 'PRODUCT',
    } as const;
    const otherUser = 'e473e226-6ca9-4dcb-8521-8a9b96d02821';
    const firstHeader = vi.fn();
    const secondHeader = vi.fn();
    const r1 = { setHeader: firstHeader } as unknown as Response;
    const r2 = { setHeader: secondHeader } as unknown as Response;
    await Promise.all([
      writer.attempt(request(), r1, event, async () => {
        writer.identify(userId);
        // Give the second request a chance to set its own user before this one writes.
        await new Promise<void>((resolve) => {
          setImmediate(resolve);
        });
        await writer.success(tx);
      }),
      writer.attempt(request(), r2, event, async () => {
        writer.identify(otherUser);
        await writer.success(tx);
      }),
    ]);
    const firstId = firstHeader.mock.calls[0][1];
    const secondId = secondHeader.mock.calls[0][1];
    expect(firstId).not.toBe(secondId);
    expect(insert).toHaveBeenCalledWith(
      expect.objectContaining({ userId, requestId: firstId }),
    );
    expect(insert).toHaveBeenCalledWith(
      expect.objectContaining({ userId: otherUser, requestId: secondId }),
    );
    const nonTransactional = {
      getRepository: () => ({ insert }),
    } as unknown as EntityManager;
    await expect(
      writer.attempt(request(), response(), event, () =>
        writer.success(nonTransactional),
      ),
    ).rejects.toThrow('Audit success must use an active transaction');
    expect(insert).toHaveBeenCalledTimes(2);
  });
});
