import { INestApplication } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import request from 'supertest';
import { vi } from 'vitest';
import { App } from 'supertest/types.js';
import { AppModule } from '../src/app.module.js';

describe('AppController (e2e)', () => {
  let app: INestApplication<App>;

  beforeEach(async () => {
    vi.stubEnv('PGHOST', undefined);
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleFixture.createNestApplication();
    await app.init();
  });

  it('/ (GET) defaults to Vietnamese and supports English', async () => {
    await request(app.getHttpServer())
      .get('/')
      .expect(200)
      .expect('Content-Language', 'vi')
      .expect('Xin chào!');
    await request(app.getHttpServer())
      .get('/')
      .set('Accept-Language', 'en')
      .expect(200)
      .expect('Content-Language', 'en')
      .expect('Hello World!');
  });

  it('/health/db (GET) returns localized HTTP 503 if PostgreSQL is not configured', async () => {
    const path = '/health/db';
    const vi = await request(app.getHttpServer())
      .get(path)
      .expect(503)
      .expect('Content-Language', 'vi');
    const en = await request(app.getHttpServer())
      .get(path)
      .set('Accept-Language', 'en')
      .expect(503)
      .expect('Content-Language', 'en');
    expect(vi.body).toMatchObject({
      statusCode: 503,
      code: 'DATABASE_UNAVAILABLE',
    });
    expect(en.body).toMatchObject({
      statusCode: 503,
      code: 'DATABASE_UNAVAILABLE',
      message: 'Database unavailable',
    });
    expect(vi.body.message).not.toBe(en.body.message);
  });

  afterEach(async () => {
    vi.unstubAllEnvs();
    await app.close();
  });
});
