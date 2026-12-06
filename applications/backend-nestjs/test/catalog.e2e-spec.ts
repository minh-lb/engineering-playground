import type { IncomingImage } from '../src/catalog/utils/catalog-images.js';
import type { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import type { App } from 'supertest/types.js';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AppModule } from '../src/app.module.js';
import { AuthSessionService } from '../src/auth/services/auth-session.service.js';
import { AuthError } from '../src/auth/utils/auth-error.js';
import { CatalogService } from '../src/catalog/services/catalog.service.js';

const origin = 'http://localhost:3000';
const id = '00000000-0000-4000-a000-000000000000';
const listCategories = vi.fn(() => []);
const addProduct = vi.fn((body: object) => ({ id, ...body }));
const upload = vi.fn((_productId: string, files?: IncomingImage[]) => ({
  id,
  count: files?.length ?? 0,
}));
const user = {
  id,
  email: 'tester@example.test',
  displayName: 'Tester',
  preferredLocale: 'vi',
};

describe('catalog HTTP boundary', () => {
  let app: INestApplication<App>;

  beforeEach(async () => {
    vi.stubEnv('PGHOST', undefined);
    vi.stubEnv('APP_ORIGIN', origin);
    vi.stubEnv('AUTH_SEED_EMAIL', undefined);
    vi.stubEnv('AUTH_SEED_PASSWORD', undefined);
    vi.stubEnv('S3_BUCKET', undefined);
    vi.clearAllMocks();
    const module = await Test.createTestingModule({ imports: [AppModule] })
      .overrideProvider(AuthSessionService)
      .useValue({
        current: (token?: string) => {
          if (token !== 'sample') throw new AuthError('UNAUTHENTICATED');
          return user;
        },
      })
      .overrideProvider(CatalogService)
      .useValue({ listCategories, addProduct, upload })
      .compile();
    app = module.createNestApplication();
    await app.init();
  });

  afterEach(async () => {
    await app?.close();
    vi.unstubAllEnvs();
  });

  it('requires a session before accessing catalog records', async () => {
    await request(app.getHttpServer())
      .get('/api/catalog/categories')
      .expect(401);
    expect(listCategories).not.toHaveBeenCalled();
    await request(app.getHttpServer())
      .get('/api/catalog/categories')
      .set('Cookie', 'ep_session=sample')
      .expect(200, [])
      .expect('Cache-Control', 'private, no-store');
  });

  it('rejects wrong Origin before parsing the mutation', async () => {
    const result = await request(app.getHttpServer())
      .post('/api/catalog/products')
      .set('Cookie', 'ep_session=sample')
      .set('Origin', 'https://elsewhere.test')
      .set('Accept-Language', 'en')
      .send({})
      .expect(403)
      .expect('Content-Language', 'en');
    expect(result.body.code).toBe('INVALID_ORIGIN');
    expect(addProduct).not.toHaveBeenCalled();
  });

  it('validates and transforms input while preserving money precision', async () => {
    const send = (data: object) =>
      request(app.getHttpServer())
        .post('/api/catalog/products')
        .set('Cookie', 'ep_session=sample')
        .set('Origin', origin)
        .send(data);
    const body = {
      categoryId: id,
      name: 'Thing',
      sku: 'lower-01',
      price: '99999999999999999.99',
    };
    await send({ ...body, price: '1.000' }).expect(400);
    const created = await send(body).expect(201);
    expect(created.body).toMatchObject({
      id,
      price: body.price,
      sku: 'LOWER-01',
      status: 'ACTIVE',
    });
  });

  it('supports the documented multipart field', async () => {
    await request(app.getHttpServer())
      .post(`/api/catalog/products/${id}/images`)
      .set('Cookie', 'ep_session=sample')
      .set('Origin', origin)
      .attach('images', Buffer.from('one'), {
        filename: 'one.jpg',
        contentType: 'image/jpeg',
      })
      .attach('images', Buffer.from('two'), {
        filename: 'two.jpg',
        contentType: 'image/jpeg',
      })
      .expect(201, { id, count: 2 });
    expect(upload).toHaveBeenCalledTimes(1);
  });
});
