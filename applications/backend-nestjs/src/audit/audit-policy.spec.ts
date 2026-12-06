import { describe, expect, it } from 'vitest';
import { auditPolicy } from './audit-policy.js';

describe('audit operation policy', () => {
  it.each([
    ['POST', '/api/auth/login', 'PasswordLogin'],
    ['GET', '/api/auth/sso/start', 'StartSso'],
    ['GET', '/api/auth/sso/callback', 'CompleteSso'],
    ['HEAD', '/api/auth/sso/callback', 'CompleteSso'],
    ['POST', '/api/auth/logout', 'Logout'],
    ['PATCH', '/api/auth/preferences', 'UpdateUserPreferences'],
    ['POST', '/api/catalog/categories', 'CreateCategory'],
    ['PATCH', '/api/catalog/categories/:id', 'UpdateCategory'],
    ['DELETE', '/api/catalog/categories/:id', 'DeleteCategory'],
    ['POST', '/api/catalog/products', 'CreateProduct'],
    ['PUT', '/api/catalog/products/:productId', 'UpdateProduct'],
    ['DELETE', '/api/catalog/products/:id', 'DeleteProduct'],
    ['POST', '/api/catalog/products/:id/images', 'UploadProductImages'],
    [
      'PATCH',
      '/api/catalog/products/:id/images/:imageId/primary',
      'SetPrimaryProductImage',
    ],
    [
      'DELETE',
      '/api/catalog/products/:id/images/:imageId',
      'DeleteProductImage',
    ],
  ])(
    'classifies %s %s as %s without inspecting client-supplied data',
    (method, path, eventName) => {
      expect(auditPolicy(method, path)).toMatchObject({
        kind: 'record',
        event: { eventName },
      });
    },
  );

  it('skips reads and never guesses the meaning of an unregistered mutation', () => {
    expect(auditPolicy('GET', '/api/audit-logs/:id')).toEqual({ kind: 'skip' });
    expect(auditPolicy('GET', '/health/db')).toEqual({ kind: 'skip' });
    expect(auditPolicy('POST', '/api/unknown/mutation')).toEqual({
      kind: 'unclassified',
    });
    expect(auditPolicy('POST')).toEqual({ kind: 'unclassified' });
  });
});
