import { randomUUID } from 'node:crypto';
import { expect } from '@playwright/test';
import { test } from '../catalog-browser/catalog-test';

test('Chỉ quản trị viên đọc được nhật ký; đăng nhập, lỗi và đăng xuất đều có lịch sử', async ({ page, playwright, baseURL, catalogSession }) => {
  const admin = await playwright.request.newContext({ baseURL, storageState: catalogSession });
  const guest = await playwright.request.newContext({ baseURL, extraHTTPHeaders: { Origin: baseURL! } });
  try {
    let failedId: string;
    let ssoId: string;
    // Bước 1. Khách thử truy cập; sau đó đăng nhập sai với dữ liệu riêng.
    // Mong đợi: 401, và log thất bại không chứa thông tin đã nhập.
    await test.step('1. Khách không xem được log; đăng nhập sai lưu lý do an toàn', async () => {
      expect((await guest.get('/api/audit-logs')).status()).toBe(401);
      const email = `private-${randomUUID()}@example.test`;
      const password = `private-${randomUUID()}`;
      const failure = await guest.post('/api/auth/login', {
        data: { email, password }, headers: { 'User-Agent': password },
      });
      expect(failure.status()).toBe(401);
      failedId = failure.headers()['x-audit-request-id'];
      expect(failedId).toMatch(/^[\da-f-]{36}$/);
      const list = await admin.get('/api/audit-logs', { params: { module: 'AUTH', action: 'LOGIN', status: 'FAILURE', pageSize: 50 } });
      let row: Record<string, unknown> | undefined;
      for (const item of (await list.json()).items) {
        const detail = await admin.get(`/api/audit-logs/${item.id}`);
        const data = await detail.json();
        if (data.requestId !== failedId) continue;
        row = data;
        expect(JSON.stringify(data)).not.toContain(email);
        expect(JSON.stringify(data)).not.toContain(password);
        break;
      }
      expect(row).toMatchObject({ userId: null, actorIdentifier: null, errorMessage: 'INVALID_CREDENTIALS',
        oldValues: null, newValues: null, userAgent: 'Other', eventName: 'PasswordLogin' });
    });

    // Bước 2. Đăng nhập bằng tài khoản Keycloak không có quyền Audit Log.
    // Mong đợi: Không có menu; URL trực tiếp về Tổng quan; list và detail đều 403.
    await test.step('2. Người dùng thường bị chặn cả UI, list và detail', async () => {
      await page.goto('/login');
      await page.getByRole('link', { name: 'Đăng nhập bằng Keycloak' }).click();
      await page.locator('#username').fill('sso@playground.local');
      await page.locator('#password').fill('Playground-sso-2026!');
      await page.locator('#kc-login').click();
      await expect(page).toHaveURL(/\/dashboard$/);
      await expect(page.getByRole('link', { name: 'Nhật ký hoạt động' })).toHaveCount(0);
      const { user } = await (await page.request.get('/api/auth/session')).json();
      ssoId = user.id;
      expect(user.canViewAuditLogs).toBe(false);
      expect((await page.request.get('/api/audit-logs')).status()).toBe(403);
      const list = await admin.get('/api/audit-logs', { params: { userId: ssoId, action: 'LOGIN', status: 'SUCCESS' } });
      const [event] = (await list.json()).items;
      expect(event).toMatchObject({ action: 'LOGIN', status: 'SUCCESS', userId: ssoId, eventName: 'CompleteSso' });
      expect((await page.request.get(`/api/audit-logs/${event.id}`)).status()).toBe(403);
      await page.goto('/audit-logs');
      await expect(page).toHaveURL(/\/dashboard$/);
      await expect(page.getByRole('heading', { name: 'Nhật ký hoạt động' })).toHaveCount(0);
    });

    // Bước 3. Đăng xuất rồi mở lại log bằng quản trị viên.
    // Mong đợi: Phiên đã đóng, dòng mới nhất là LOGOUT của đúng người dùng, truy vết được request ID.
    await test.step('3. Đăng xuất thu hồi phiên và lưu actor phía máy chủ', async () => {
      const result = await page.request.post('/api/auth/logout', { headers: { Origin: baseURL! } });
      expect(result.status()).toBe(204);
      expect((await page.request.get('/api/auth/session')).status()).toBe(401);
      const list = await admin.get('/api/audit-logs', { params: { userId: ssoId, action: 'LOGOUT' } });
      const [logout] = (await list.json()).items;
      expect(logout).toMatchObject({ action: 'LOGOUT', userId: ssoId, status: 'SUCCESS' });
      const detail = await admin.get(`/api/audit-logs/${logout.id}`);
      expect(await detail.json()).toMatchObject({ requestId: result.headers()['x-audit-request-id'] });
    });
  } finally {
    await guest.dispose();
    await admin.dispose();
  }
});
