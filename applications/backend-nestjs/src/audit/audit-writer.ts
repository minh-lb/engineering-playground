import { AsyncLocalStorage } from 'node:async_hooks';
import { randomUUID } from 'node:crypto';
import { HttpException, Injectable, Logger } from '@nestjs/common';
import type { Response } from 'express';
import type { EntityManager } from 'typeorm';
import { SsoRedirectError } from '../auth/filters/sso-redirect.filter.js';
import { AuthError } from '../auth/utils/auth-error.js';
import { CatalogError } from '../catalog/utils/catalog-error.js';
import { DatabaseService } from '../database/services/database.service.js';
import { getAuditActor } from './audit-access.js';
import type { AuditRequest } from './audit-access.js';
import { auditLogs } from './audit-record.js';
import { allowedSnapshot } from './audit-snapshot.js';
import type { AuditEvent, AuditRow, Snapshot } from './audit-record.js';

type Change = {
  userId?: string;
  resourceId?: string;
  oldValues?: Snapshot;
  newValues?: Snapshot;
};
type Scope = AuditEvent & {
  requestId: string;
  userId?: string;
  userAgent: string | null;
};

const uuid = /^[\da-f]{8}(?:-[\da-f]{4}){3}-[\da-f]{12}$/i;
export function safeId(value?: string): string | null {
  return value && uuid.test(value) ? value.toLowerCase() : null;
}

export function safeFailure(error: unknown): string {
  if (error instanceof SsoRedirectError) return safeFailure(error.cause);
  if (error instanceof AuthError || error instanceof CatalogError)
    return error.code;
  if (error instanceof HttpException) {
    switch (error.getStatus()) {
      case 400:
        return 'INVALID_REQUEST';
      case 401:
        return 'UNAUTHENTICATED';
      case 403:
        return 'FORBIDDEN';
      case 413:
        return 'PAYLOAD_TOO_LARGE';
      case 503:
        return 'SERVICE_UNAVAILABLE';
    }
  }
  return 'OPERATION_FAILED';
}

// Only a coarse browser label, never the request header itself.
export function browserFamily(agent?: string): string | null {
  if (!agent) return null;
  if (/Edg(?:A|iOS)?\//.test(agent)) return 'Edge';
  if (/(?:Chrome|CriOS)\//.test(agent)) return 'Chrome';
  if (/(?:Firefox|FxiOS)\//.test(agent)) return 'Firefox';
  if (/Safari\//.test(agent)) return 'Safari';
  return 'Other';
}

@Injectable()
export class AuditWriter {
  private readonly context = new AsyncLocalStorage<Scope>();
  private readonly logger = new Logger(AuditWriter.name);

  constructor(private readonly database: DatabaseService) {}

  async attempt<T>(
    request: AuditRequest,
    response: Response,
    event: AuditEvent,
    operation: () => Promise<T>,
  ): Promise<T> {
    const requestId = randomUUID();
    const scope: Scope = {
      ...event,
      requestId,
      userId: getAuditActor(request),
      userAgent: browserFamily(request.get('user-agent')),
    };
    response.setHeader('X-Audit-Request-Id', requestId);
    return this.context.run(scope, async () => {
      try {
        return await operation();
      } catch (error) {
        const code = safeFailure(error);
        // Unadmitted auth traffic is not a business event. Do not amplify it into DB writes.
        if (
          scope.module === 'AUTH' &&
          (code === 'INVALID_ORIGIN' ||
            code === 'TOO_MANY_REQUESTS' ||
            (scope.resourceType === 'USER' && !scope.userId))
        )
          throw error;
        try {
          await this.database.data.getRepository(auditLogs).insert({
            ...this.row(scope, { resourceId: scope.resourceId }),
            status: 'FAILURE',
            errorMessage: code,
          });
        } catch {
          this.logger.error(
            `audit_failure_write_failed requestId=${requestId} module=${scope.module} action=${scope.action} code=${code}`,
          );
        }
        throw error;
      }
    });
  }

  identify(userId: string): void {
    const scope = this.context.getStore();
    if (scope) scope.userId = userId;
  }

  async success(manager: EntityManager, change: Change = {}): Promise<void> {
    const scope = this.context.getStore();
    if (!scope) return;
    if (!manager.queryRunner?.isTransactionActive)
      throw new Error('Audit success must use an active transaction');
    try {
      await manager.getRepository(auditLogs).insert(this.row(scope, change));
    } catch (error) {
      this.logger.error(
        `audit_success_write_failed requestId=${scope.requestId} module=${scope.module} action=${scope.action}`,
      );
      throw error;
    }
  }

  private row(scope: Scope, change: Change): AuditRow {
    const userId = safeId(change.userId ?? scope.userId);
    return {
      id: randomUUID(),
      userId,
      actorIdentifier: userId ? `user:${userId}` : null,
      action: scope.action,
      eventName: scope.eventName,
      module: scope.module,
      resourceType: scope.resourceType,
      resourceId: safeId(change.resourceId ?? scope.resourceId),
      oldValues: allowedSnapshot(scope.resourceType, change.oldValues),
      newValues: allowedSnapshot(scope.resourceType, change.newValues),
      status: 'SUCCESS',
      errorMessage: null,
      ipAddress: null, // No configured trusted proxy chain.
      userAgent: scope.userAgent,
      requestId: scope.requestId,
      createdAt: new Date(),
    };
  }
}
