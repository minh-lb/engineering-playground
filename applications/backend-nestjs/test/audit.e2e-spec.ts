import {
  Controller,
  Get,
  Put,
  Post,
  type INestApplication,
} from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import type { App } from 'supertest/types.js';
import { vi } from 'vitest';
import { AppModule } from '../src/app.module.js';

const futureHandler = vi.fn();

@Controller()
class NewRoutesWithoutAuditDecorators {
  @Put('api/catalog/products/:productId')
  update() {
    return { updated: true };
  }

  @Post('api/other/write')
  unclassified() {
    futureHandler();
  }

  @Get('api/other/read')
  read() {
    return { readOnly: true };
  }
}

describe('global audit route coverage', () => {
  let app: INestApplication<App>;

  beforeAll(async () => {
    vi.stubEnv('PGHOST', undefined);
    const module = await Test.createTestingModule({
      imports: [AppModule],
      controllers: [NewRoutesWithoutAuditDecorators],
    }).compile();
    app = module.createNestApplication();
    await app.init();
  });

  afterAll(async () => {
    await app.close();
    vi.unstubAllEnvs();
  });

  it('automatically starts tracking a new conventional mutation without any decorator', async () => {
    const id = 'f6c174ab-19d5-4b0e-ad66-1d8fc699e3ec';
    const response = await request(app.getHttpServer())
      .put(`/api/catalog/products/${id}?actor=not-trusted`)
      .expect(200);
    expect(response.headers['x-audit-request-id']).toMatch(/^[\da-f-]{36}$/);
  });

  it('fails closed before a new unknown write can run and leaves reads alone', async () => {
    await request(app.getHttpServer()).post('/api/other/write').expect(503);
    const response = await request(app.getHttpServer())
      .get('/api/other/read')
      .expect(200);
    expect(futureHandler).not.toHaveBeenCalled();
    expect(response.headers['x-audit-request-id']).toBeUndefined();
  });
});
