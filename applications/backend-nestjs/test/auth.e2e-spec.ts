import type { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import type { App } from 'supertest/types.js';
import { afterEach, beforeEach, describe, it, vi } from 'vitest';
import { AppModule } from '../src/app.module.js';

describe('Authentication HTTP contract', () => {
  let app: INestApplication<App>;
  const origin = 'http://localhost:3000';
  const login = { email: 'demo@example.com', password: 'a-strong-password' };

  beforeEach(async () => {
    for (const name of [
      'PGHOST',
      'AUTH_SEED_EMAIL',
      'AUTH_SEED_PASSWORD',
      'KEYCLOAK_ISSUER',
      'KEYCLOAK_CLIENT_ID',
    ]) {
      vi.stubEnv(name, undefined);
    }
    vi.stubEnv('APP_ORIGIN', origin);
    const host = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();
    app = host.createNestApplication();
    await app.init();
  });

  afterEach(async () => {
    await app?.close();
    vi.unstubAllEnvs();
  });

  it('does not expose a session without an opaque token', async () => {
    await request(app.getHttpServer())
      .get('/api/auth/session')
      .expect(401)
      .expect('Cache-Control', 'no-store');
  });

  it('rejects cross-origin mutations before touching the database', async () => {
    await request(app.getHttpServer())
      .post('/api/auth/login')
      .set('Origin', 'https://other.test')
      .send(login)
      .expect(403);
    await request(app.getHttpServer()).post('/api/auth/logout').expect(403);
  });

  it('validates credentials and reports an unavailable database safely', async () => {
    await request(app.getHttpServer())
      .post('/api/auth/login')
      .set('Origin', origin)
      .send({ email: 'x' })
      .expect(400);
    await request(app.getHttpServer())
      .post('/api/auth/login')
      .set('Origin', origin)
      .send(login)
      .expect(503);
  });

  it('supports idempotent logout without storing a session', async () => {
    await request(app.getHttpServer())
      .post('/api/auth/logout')
      .set('Origin', origin)
      .expect(204)
      .expect(
        'Set-Cookie',
        /ep_session=; Path=\/; Expires=.*HttpOnly; SameSite=Lax/,
      );
  });

  it('fails closed when OAuth configuration or the browser binding is absent', async () => {
    await request(app.getHttpServer())
      .get('/api/auth/sso/start')
      .expect(302)
      .expect('Location', '/login?error=sso')
      .expect('Referrer-Policy', 'no-referrer');
    await request(app.getHttpServer())
      .get('/api/auth/sso/callback?code=demo&state=missing-browser-binding')
      .expect(302)
      .expect('Location', '/login?error=sso')
      .expect('Referrer-Policy', 'no-referrer');
  });
});
