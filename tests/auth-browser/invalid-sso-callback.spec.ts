import { expect, test } from '@playwright/test';

test('Từ chối callback SSO sai mà không tạo phiên', async ({ page }) => {
// Bước 1: Mở đường dẫn trả về từ Keycloak với dữ liệu không hợp lệ.
// Mong đợi: Chuyển về trang đăng nhập với dấu hiệu lỗi SSO (`/login?error=sso`).
  await test.step('1. Mở đường dẫn trả về từ Keycloak với dữ liệu không hợp lệ', async () => {
    await page.goto('/api/auth/sso/callback?state=bad-state&code=bad-code');
    await expect(page).toHaveURL(/\/login\?error=sso$/);
  });

// Bước 2: Kiểm tra phiên sau khi SSO thất bại.
// Mong đợi: Ứng dụng báo chưa đăng nhập (HTTP 401).
  await test.step('2. Kiểm tra phiên sau khi SSO thất bại', async () => {
    const response = await page.request.get('/api/auth/session');
    expect(response.status()).toBe(401);
  });
});
