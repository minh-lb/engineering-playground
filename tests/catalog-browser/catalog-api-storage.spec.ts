import { execFileSync } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { expect, test } from '@playwright/test';

const catalog = '/api/catalog';
const fixtures = resolve(__dirname, 'fixtures');
const bucket = 'playground-product-images';
const useCompose = process.env.CATALOG_ASSERT_COMPOSE === '1';
const composeDir = resolve(__dirname, '../../applications');

function compose(service: string, args: string[]) {
  return execFileSync('docker', ['compose', 'exec', '-T', service, ...args], {
    cwd: composeDir, encoding: 'utf8', timeout: 12_000,
  }).trim();
}

function listedKeys(prefix: string): string[] {
  // The pinned LocalStack may omit KeyCount for an empty listing. Check actual keys.
  const result: { Contents?: Array<{ Key: string }> } = JSON.parse(compose('localstack-s3', [
    'awslocal', 's3api', 'list-objects-v2', '--bucket', bucket, '--prefix', prefix, '--output', 'json',
  ]));
  return (result.Contents ?? []).map(({ Key }) => Key);
}

test('API bảo vệ ảnh, lưu đúng dữ liệu trong PostgreSQL và xóa object khỏi S3', async ({ playwright, baseURL }) => {
  const guest = await playwright.request.newContext({ baseURL });
  const api = await playwright.request.newContext({ baseURL, extraHTTPHeaders: { Origin: baseURL!, 'Accept-Language': 'en' } });
  let categoryId: string | undefined;
  let productId: string | undefined;
  const sku = `E2E-S3-${randomUUID()}`;
  try {
    // Bước 1. Đăng nhập và tạo dữ liệu riêng cho test.
    // Mong đợi: Phiên hợp lệ mới tạo được danh mục và sản phẩm.
    await test.step('1. Đăng nhập và tạo danh mục, sản phẩm trống ảnh', async () => {
      const login = await api.post('/api/auth/login', {
        data: { email: 'local@playground.local', password: 'Playground-local-2026!' },
      });
      expect(login.ok()).toBe(true);
      const category = await api.post(`${catalog}/categories`, { data: { name: sku, description: '' } });
      expect(category.status()).toBe(201);
      categoryId = (await category.json()).id;
      const created = await api.post(`${catalog}/products`, {
        data: { name: 'Storage verification', categoryId, sku, description: '', status: 'ACTIVE', price: '19.95' },
      });
      expect(created.status()).toBe(201);
      const product = await created.json();
      productId = product.id;
      expect(product).toMatchObject({ price: '19.95', images: [] });
      const duplicate = await api.post(`${catalog}/products`, {
        data: { name: 'Duplicate SKU', categoryId, sku: sku.toLowerCase(), price: '19.95' },
      });
      expect(duplicate.status()).toBe(409);
      expect(await duplicate.json()).toMatchObject({ code: 'DUPLICATE_SKU' });
      const invalidCategory = await api.patch(`${catalog}/products/${productId}`, { data: { categoryId: randomUUID() } });
      expect(invalidCategory.status()).toBe(400);
      expect(await invalidCategory.json()).toMatchObject({ code: 'INVALID_CATEGORY' });
    });

    const bytes = readFileSync(resolve(fixtures, 'teal.png'));
    const second = readFileSync(resolve(fixtures, 'amber.png'));
    const productPath = `${catalog}/products/${productId}`;
    const imagesPath = `${productPath}/images`;
    let firstImageId: string;
    let secondImageId: string;

    // Bước 2. Gửi lô ảnh chứa file không phải ảnh, sau đó gửi hai ảnh PNG hợp lệ.
    // Mong đợi: Lô lỗi không lưu ảnh; lô hợp lệ lưu đủ hai ảnh và chọn ảnh đầu làm đại diện.
    await test.step('2. Từ chối file sai, sau đó lưu đồng thời hai ảnh hợp lệ', async () => {
      const append = (data: FormData, name: string, buffer: Buffer) => {
        data.append('images', new Blob([new Uint8Array(buffer)], { type: 'image/png' }), name);
      };
      const malformed = new FormData();
      append(malformed, 'valid.png', bytes);
      // A PNG with the correct signature but a corrupt checksum, not merely a disguised text file.
      const corrupt = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jRzQAAAAASUVORK5CYII=', 'base64');
      append(malformed, 'corrupt.png', corrupt);
      const bad = await api.post(imagesPath, { multipart: malformed });
      expect(bad.status()).toBe(400);
      expect(await bad.json()).toMatchObject({ code: 'INVALID_IMAGES' });
      expect((await (await api.get(productPath)).json()).images).toEqual([]);
      const multipart = new FormData();
      append(multipart, 'teal.png', bytes);
      append(multipart, 'amber.png', second);
      const upload = await api.post(imagesPath, { multipart });
      expect(upload.status()).toBe(201);
      const images = (await upload.json()).images;
      expect(images).toHaveLength(2);
      expect(images.filter((image: { isPrimary: boolean }) => image.isPrimary)).toHaveLength(1);
      firstImageId = images.find((image: { isPrimary: boolean }) => image.isPrimary).id;
      secondImageId = images.find((image: { isPrimary: boolean }) => !image.isPrimary).id;
    });

    let objectKey: string | undefined;
    // Bước 3. Đọc nội dung có phiên và kiểm tra PostgreSQL/LocalStack nếu chạy trong Compose.
    // Mong đợi: Đúng từng byte, khách không có phiên không đọc được, và S3 có đúng object key trong database.
    await test.step('3. Kiểm tra ảnh được bảo vệ và trùng khớp object đã lưu', async () => {
      const imagePath = `${imagesPath}/${firstImageId}/content`;
      expect((await guest.get(imagePath)).status()).toBe(401);
      const download = await api.get(imagePath);
      expect(download.status()).toBe(200);
      expect(download.headers()['content-type']).toMatch(/^image\/png/);
      expect(await download.body()).toEqual(bytes);
      if (useCompose) {
        expect(firstImageId).toMatch(/^[0-9a-f-]{36}$/);
        objectKey = compose('db-postgresql', ['psql', '-XAt', '-v', 'ON_ERROR_STOP=1', '-U', 'playground', '-d', 'playground',
          '-c', `select object_key from product_images where id = '${firstImageId}' and size_bytes = ${bytes.length}`]);
        expect(objectKey).toBe(`products/${productId}/${firstImageId}.png`);
        const size = compose('localstack-s3', ['awslocal', 's3api', 'head-object', '--bucket', bucket, '--key', objectKey,
          '--query', 'ContentLength', '--output', 'text']);
        expect(Number(size)).toBe(bytes.length);
        expect(listedKeys(objectKey)).toContain(objectKey);
      }
    });

    // Bước 4. Xóa ảnh đại diện rồi xóa sản phẩm và danh mục.
    // Mong đợi: Ảnh còn lại tự được chọn, metadata biến mất và object được dọn.
    await test.step('4. Xóa ảnh đại diện, tự chọn ảnh còn lại và dọn object S3', async () => {
      const removed = await api.delete(`${imagesPath}/${firstImageId}`);
      expect(removed.status()).toBe(200);
      expect((await removed.json()).images).toEqual([expect.objectContaining({ id: secondImageId, isPrimary: true })]);
      expect((await api.get(`${imagesPath}/${firstImageId}/content`)).status()).toBe(404);
      if (useCompose) {
        await expect.poll(() => listedKeys(objectKey!), { timeout: 20_000 }).not.toContain(objectKey);
      }
      expect((await api.delete(productPath)).status()).toBe(204);
      expect((await api.get(productPath)).status()).toBe(404);
      productId = undefined;
      expect((await api.delete(`${catalog}/categories/${categoryId}`)).status()).toBe(204);
      categoryId = undefined;
    });
  } finally {
    try {
      if (productId) await api.delete(`${catalog}/products/${productId}`);
      if (categoryId) await api.delete(`${catalog}/categories/${categoryId}`);
    } finally {
      await guest.dispose();
      await api.dispose();
    }
  }
});
