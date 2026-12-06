import { expect, test } from '@playwright/test';

test('Từ chối callback SSO sai mà không tạo phiên', async ({ page }) => {
  await test.step('1. Mở đường dẫn trả về từ Keycloak với dữ liệu không hợp lệ. Mong đợi: về trang đăng nhập với lỗi SSO', async () => {
    await page.goto('/api/auth/sso/callback?state=bad-state&code=bad-code');
    await expect(page).toHaveURL(/\/login\?error=sso$/);
  });

  await test.step('2. Kiểm tra phiên sau khi SSO thất bại. Mong đợi: ứng dụng báo chưa đăng nhập', async () => {
    const response = await page.request.get('/api/auth/session');
    expect(response.status()).toBe(401);
  });
});
