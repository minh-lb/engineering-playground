import type { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import type { App } from 'supertest/types.js';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  SESSION_REPOSITORY,
  USER_REPOSITORY,
} from '../src/auth/repositories/auth-repositories.js';
import type { UserRepository } from '../src/auth/repositories/auth-repositories.js';
import type { User } from '../src/auth/entities/auth-records.js';
import { tokenHash } from '../src/auth/utils/auth-crypto.js';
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

describe('Authentication language preferences', () => {
  let app: INestApplication<App>;
  const origin = 'http://localhost:3000';
  const token = 'x'.repeat(43);
  const cookie = `ep_session=${token}`;
  const user: User = {
    id: '11a0c1ee-a11a-4ee0-88ca-ff0a4a00dd11',
    email: 'person@example.test',
    displayName: 'Person',
    passwordHash: null,
    oidcIssuer: 'https://issuer.example.test',
    oidcSubject: 'person',
    createdAt: new Date(),
    preferredLocale: 'vi',
  };
  const other: User = { ...user, id: '22a0c1ee-a22a-4ee0-88ca-ff0a4a00dd22' };
  const accounts = new Map<string, User>();
  const updatePreferredLocale = vi.fn<UserRepository['updatePreferredLocale']>(
    async (id, preferredLocale) => {
      const current = accounts.get(id);
      if (!current) return false;
      accounts.set(id, { ...current, preferredLocale });
      return true;
    },
  );

  beforeEach(async () => {
    for (const name of ['PGHOST', 'AUTH_SEED_EMAIL', 'AUTH_SEED_PASSWORD']) {
      vi.stubEnv(name, undefined);
    }
    vi.stubEnv('APP_ORIGIN', origin);
    accounts.set(user.id, user);
    accounts.set(other.id, other);
    updatePreferredLocale.mockClear();
    const host = await Test.createTestingModule({ imports: [AppModule] })
      .overrideProvider(USER_REPOSITORY)
      .useValue({ updatePreferredLocale })
      .overrideProvider(SESSION_REPOSITORY)
      .useValue({
        findActiveUser: (hash: string) =>
          hash === tokenHash(token) ? accounts.get(user.id) : null,
      })
      .compile();
    app = host.createNestApplication();
    await app.init();
  });

  afterEach(async () => {
    await app?.close();
    vi.unstubAllEnvs();
  });

  it('defaults anonymous errors to Vietnamese and negotiates Accept-Language', async () => {
    const endpoint = '/api/auth/session';
    const vi = await request(app.getHttpServer())
      .get(endpoint)
      .expect(401)
      .expect('Content-Language', 'vi');
    const en = await request(app.getHttpServer())
      .get(endpoint)
      .set('Accept-Language', 'fr,en-US;q=0.8,vi;q=0.5')
      .expect(401)
      .expect('Content-Language', 'en');
    expect(vi.body.code).toBe('UNAUTHENTICATED');
    expect(en.body).toMatchObject({ statusCode: 401, code: 'UNAUTHENTICATED' });
    expect(en.body.message).not.toBe(vi.body.message);
  });

  it('localizes malformed JSON errors without exposing parser details', async () => {
    const result = await request(app.getHttpServer())
      .patch('/api/auth/preferences')
      .set('Content-Type', 'application/json')
      .set('Accept-Language', 'en')
      .send('{database-password="}')
      .expect(400)
      .expect('Content-Language', 'en');
    expect(result.body).toEqual({
      statusCode: 400,
      code: 'INVALID_REQUEST',
      message: 'Invalid request.',
    });
  });

  it('requires the intended origin and a valid session to update preferences', async () => {
    const endpoint = '/api/auth/preferences';
    await request(app.getHttpServer())
      .patch(endpoint)
      .set('Cookie', cookie)
      .send({ locale: 'en' })
      .expect(403);
    await request(app.getHttpServer())
      .patch(endpoint)
      .set('Origin', origin)
      .send({ locale: 'en' })
      .expect(401);
    expect(updatePreferredLocale).not.toHaveBeenCalled();
  });

  it('uses the account preference for authenticated errors and updates only that account', async () => {
    const update = (body: object) =>
      request(app.getHttpServer())
        .patch('/api/auth/preferences')
        .set('Origin', origin)
        .set('Cookie', cookie)
        .set('Accept-Language', 'en')
        .send(body);
    const invalid = await update({ locale: 'fr' })
      .expect(400)
      .expect('Content-Language', 'vi');
    expect(invalid.body.code).toBe('INVALID_LOCALE');
    await update({ locale: 'en', userId: other.id }).expect(400);
    expect(updatePreferredLocale).not.toHaveBeenCalled();

    const saved = await update({ locale: 'en' })
      .expect(200)
      .expect('Content-Language', 'en');
    expect(saved.body).toEqual({
      user: {
        id: user.id,
        email: user.email,
        displayName: user.displayName,
        preferredLocale: 'en',
        canViewAuditLogs: false,
      },
    });
    expect(updatePreferredLocale.mock.calls).toEqual([[user.id, 'en']]);
    expect(accounts.get(other.id)?.preferredLocale).toBe('vi');

    const session = await request(app.getHttpServer())
      .get('/api/auth/session')
      .set('Cookie', cookie)
      .set('Accept-Language', 'vi')
      .expect(200)
      .expect('Content-Language', 'en');
    expect(session.body.user.preferredLocale).toBe('en');
  });
});
