import { randomUUID } from 'node:crypto';
import { expect } from '@playwright/test';
import { test } from '../catalog-browser/catalog-test';

test('Quản trị viên lọc, phân trang và xem so sánh trước/sau; không lộ nội dung nhạy cảm', async ({ page, context, playwright, baseURL, catalogSession }) => {
  await context.addCookies(catalogSession.cookies);
  const api = await playwright.request.newContext({ baseURL, storageState: catalogSession, extraHTTPHeaders: { Origin: baseURL! } });
  const privateText = `secret-marker-${randomUUID()}`;
  let categoryId: string | undefined;
  let productId: string | undefined;
  let updateRequestId: string | undefined;
  try {
    // Bước 1. Tạo, sửa và xóa thử đối tượng. Mong đợi: log có actor, trạng thái, thời gian và đối tượng.
    await test.step('1. Tạo sản phẩm và cập nhật giá thành công', async () => {
      const category = await api.post('/api/catalog/categories', { data: { name: privateText } });
      expect(category.status()).toBe(201);
      categoryId = (await category.json()).id;
      const created = await api.post('/api/catalog/products', {
        data: { categoryId, name: privateText, sku: `AUDIT-${randomUUID()}`, price: '10.00', status: 'ACTIVE' },
      });
      expect(created.status()).toBe(201);
      productId = (await created.json()).id;
      const blocked = await api.delete(`/api/catalog/categories/${categoryId}`);
      expect(blocked.status()).toBe(409);
      const changed = await api.patch(`/api/catalog/products/${productId}`, {
        data: { price: '12.50', description: privateText },
      });
      expect(changed.status()).toBe(200);
      updateRequestId = changed.headers()['x-audit-request-id'];
      expect(updateRequestId).toMatch(/^[\da-f-]{36}$/);
    });

    // Bước 2. Tìm theo đối tượng, lọc, lấy 1 bản ghi mỗi trang.
    // Mong đợi: Giới hạn và thứ tự do server áp dụng, lọc không khớp trả rỗng.
    await test.step('2. Kiểm tra hợp đồng API tìm kiếm, lọc và phân trang', async () => {
      const from = new Date(Date.now() - 60_000).toISOString();
      const to = new Date(Date.now() + 60_000).toISOString();
      const params = { q: productId!, module: 'CATALOG', status: 'SUCCESS', pageSize: 1, from, to };
      const first = await api.get('/api/audit-logs', { params });
      expect(first.ok()).toBe(true);
      expect(first.headers()['cache-control']).toContain('no-store');
      const latest = await first.json();
      expect(latest).toMatchObject({ total: 2, page: 1, pageSize: 1, items: [
        { action: 'UPDATE', resourceId: productId, status: 'SUCCESS' },
      ] });
      expect(latest.items[0].requestId).toBeUndefined();
      const second = await api.get('/api/audit-logs', { params: { ...params, page: 2, userId: latest.items[0].userId } });
      expect(await second.json()).toMatchObject({ total: 2, page: 2, items: [{ action: 'CREATE' }] });
      const byEvent = await api.get('/api/audit-logs', { params: { ...params, eventName: 'UpdateProduct' } });
      expect(await byEvent.json()).toMatchObject({ total: 1, items: [{ eventName: 'UpdateProduct', eventSource: 'catalog' }] });
      expect((await api.get('/api/audit-logs', { params: { eventName: 'not valid' } })).status()).toBe(400);
      const third = await api.get('/api/audit-logs', { params: { ...params, page: 3 } });
      expect(await third.json()).toMatchObject({ total: 2, page: 3, items: [] });
      const empty = await api.get('/api/audit-logs', { params: { ...params, q: '%' } });
      expect(await empty.json()).toMatchObject({ total: 0, items: [] });
      expect((await api.get('/api/audit-logs?from=2026-02-31T00:00:00Z')).status()).toBe(400);
      expect((await api.get(`/api/audit-logs/${randomUUID()}`)).status()).toBe(404);
      const failure = await api.get('/api/audit-logs', { params: { q: categoryId!, status: 'FAILURE', action: 'DELETE' } });
      const failedRow = (await failure.json()).items[0];
      expect(failedRow).toMatchObject({ action: 'DELETE', status: 'FAILURE', resourceId: categoryId });
      const failedDetail = await api.get(`/api/audit-logs/${failedRow.id}`);
      expect(await failedDetail.json()).toMatchObject({ errorMessage: 'CATEGORY_IN_USE', oldValues: null, newValues: null });
    });

    // Bước 3. Mở trang, tìm ID và mở chi tiết cập nhật.
    // Mong đợi: Giá 10.00 → 12.50, có mã truy vết nhưng không lưu mô tả thô.
    await test.step('3. Đọc thông báo thành công/thất bại và mở chi tiết so sánh', async () => {
      await page.goto('/dashboard');
      await page.getByRole('link', { name: 'Nhật ký hoạt động' }).click();
      await expect(page.getByRole('heading', { name: 'Nhật ký hoạt động' })).toBeVisible();
      await page.getByLabel('Mã người dùng hoặc đối tượng').fill(productId!);
      await page.getByLabel('Tên sự kiện').fill('UpdateProduct');
      await page.getByRole('button', { name: 'Áp dụng' }).click();
      const update = page.getByRole('row').filter({ hasText: 'Cập nhật' }).filter({ hasText: productId! });
      await expect(page.getByRole('columnheader')).toHaveText(['Thời gian', 'Người thực hiện', 'Nội dung', 'Hành động']);
      await expect(update.getByText('Cập nhật sản phẩm: Thành công', { exact: true })).toBeVisible();
      await expect(page.getByText('Tạo sản phẩm: Thành công', { exact: true })).toHaveCount(0);
      await update.getByRole('button', { name: 'Chi tiết' }).click();
      const dialog = page.getByRole('dialog', { name: 'Chi tiết' });
      await expect(dialog.getByText('UpdateProduct', { exact: true })).toBeVisible();
      await expect(dialog.getByText('catalog', { exact: true })).toBeVisible();
      await expect(dialog.getByText(updateRequestId!, { exact: true })).toBeVisible();
      await expect(dialog.getByRole('columnheader', { name: 'Trước thay đổi' })).toBeVisible();
      await expect(dialog.getByRole('cell', { name: '10.00', exact: true })).toBeVisible();
      await expect(dialog.getByRole('cell', { name: '12.50', exact: true })).toBeVisible();
      await expect(dialog.getByText(privateText, { exact: false })).toHaveCount(0);
      const matching = await api.get('/api/audit-logs', { params: { q: productId!, action: 'UPDATE' } });
      const { id } = (await matching.json()).items[0];
      const detail = await api.get(`/api/audit-logs/${id}`);
      expect(await detail.text()).not.toContain(privateText);
      await page.keyboard.press('Escape');
      await expect(dialog).toBeHidden();
      await page.getByRole('button', { name: 'Xóa bộ lọc' }).click();
      await page.getByLabel('Mã người dùng hoặc đối tượng').fill(categoryId!);
      await page.getByRole('button', { name: 'Áp dụng' }).click();
      await expect(page.getByText('Xóa danh mục: Thất bại', { exact: true })).toBeVisible();
    });

    // Bước 4. Xóa sản phẩm và đọc lại lịch sử. Mong đợi: CREATE, UPDATE và DELETE còn đầy đủ.
    await test.step('4. Xóa đối tượng không xóa mất lịch sử của đối tượng', async () => {
      expect((await api.delete(`/api/catalog/products/${productId}`)).status()).toBe(204);
      const history = await api.get('/api/audit-logs', { params: { q: productId! } });
      expect((await history.json()).items.map((item: { action: string }) => item.action))
        .toEqual(['DELETE', 'UPDATE', 'CREATE']);
      productId = undefined;
    });
  } finally {
    if (productId) await api.delete(`/api/catalog/products/${productId}`);
    if (categoryId) await api.delete(`/api/catalog/categories/${categoryId}`);
    await api.dispose();
  }
});
