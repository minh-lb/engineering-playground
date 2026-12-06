import { execFileSync } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { resolve } from 'node:path';
import { expect } from '@playwright/test';
import { test } from '../catalog-browser/catalog-test';

const useCompose = process.env.AUDIT_ASSERT_COMPOSE === '1';
const useNative = process.env.AUDIT_ASSERT_NATIVE === '1';

function sql(text: string) {
  const args = ['-XAt', '-v', 'ON_ERROR_STOP=1', '-c', text];
  if (useNative) return execFileSync('psql', args, { encoding: 'utf8', timeout: 12_000 }).trim();
  return execFileSync('docker', ['compose', 'exec', '-T', 'db-postgresql', 'psql',
    '-U', 'playground', '-d', 'playground', ...args], {
    cwd: resolve(__dirname, '../../applications'), encoding: 'utf8', timeout: 12_000,
  }).trim();
}

test('Lỗi ghi SUCCESS rollback sản phẩm và để lại đúng một log FAILURE', async ({ playwright, baseURL, catalogSession }) => {
  test.skip(!useCompose && !useNative, 'Cần PostgreSQL dùng riêng cho test để chèn lỗi có kiểm soát.');
  const api = await playwright.request.newContext({ baseURL, storageState: catalogSession, extraHTTPHeaders: { Origin: baseURL! } });
  const sku = `AUDIT-ROLLBACK-${randomUUID()}`;
  const name = 'Audit transaction fixture';
  let categoryId: string | undefined;
  let productId: string | undefined;
  let installed = false;
  try {
    // Bước 1. Tạo một sản phẩm. Cố ý làm insert log SUCCESS của đúng sản phẩm này thất bại.
    // Mong đợi: Không ảnh hưởng log hoặc thao tác của đối tượng khác.
    await test.step('1. Tạo dữ liệu và chặn đúng log SUCCESS của một cập nhật', async () => {
      const category = await api.post('/api/catalog/categories', { data: { name } });
      expect(category.status()).toBe(201);
      categoryId = (await category.json()).id;
      const product = await api.post('/api/catalog/products', {
        data: { name, sku, categoryId, price: '10.00', status: 'ACTIVE' },
      });
      expect(product.status()).toBe(201);
      productId = (await product.json()).id;
      expect(productId).toMatch(/^[\da-f-]{36}$/);
      sql(`CREATE FUNCTION test_audit_write_failure() RETURNS trigger LANGUAGE plpgsql AS $$
        BEGIN RAISE EXCEPTION 'simulated audit insert failure'; END;
        $$;
        CREATE TRIGGER test_audit_write_failure BEFORE INSERT ON audit_logs
        FOR EACH ROW WHEN (NEW.resource_id = '${productId}' AND NEW.action = 'UPDATE' AND NEW.status = 'SUCCESS')
        EXECUTE FUNCTION test_audit_write_failure();`);
      installed = true;
    });

    // Bước 2. Sửa giá. Mong đợi: 503, giá cũ giữ nguyên, chỉ có log FAILURE cùng request ID.
    await test.step('2. Kiểm tra rollback, mã lỗi an toàn và liên kết mã truy vết', async () => {
      const update = await api.patch(`/api/catalog/products/${productId}`, { data: { price: '11.00' } });
      expect(update.status()).toBe(503);
      const requestId = update.headers()['x-audit-request-id'];
      expect(requestId).toMatch(/^[\da-f-]{36}$/);
      const actual = await api.get(`/api/catalog/products/${productId}`);
      expect(await actual.json()).toMatchObject({ price: '10.00' });
      expect(sql(`SELECT status || ':' || error_message FROM audit_logs WHERE request_id = '${requestId}'`))
        .toBe('FAILURE:DATABASE_UNAVAILABLE');
      expect(sql(`SELECT count(*) FROM audit_logs WHERE status = 'SUCCESS' AND action = 'UPDATE' AND resource_id = '${productId}'`))
        .toBe('0');
    });
  } finally {
    if (installed) sql('DROP TRIGGER test_audit_write_failure ON audit_logs; DROP FUNCTION test_audit_write_failure();');
    if (productId) await api.delete(`/api/catalog/products/${productId}`);
    if (categoryId) await api.delete(`/api/catalog/categories/${categoryId}`);
    await api.dispose();
  }
});
