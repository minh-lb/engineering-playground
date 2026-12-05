import { INestApplication } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import request from 'supertest';
import { vi } from 'vitest';
import { App } from 'supertest/types.js';
import { AppModule } from '../src/app/app.module.js';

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

  it('/ (GET)', () => {
    return request(app.getHttpServer())
      .get('/')
      .expect(200)
      .expect('Hello World!');
  });

  it('/health/db (GET) returns HTTP 503 if PostgreSQL is not configured', () => {
    return request(app.getHttpServer())
      .get('/health/db')
      .expect(503)
      .expect(({ body }) => {
        expect(body.message).toBe('Database unavailable');
      });
  });

  afterEach(async () => {
    vi.unstubAllEnvs();
    await app.close();
  });
});
