import { expect, test } from '@playwright/test';

test('Từ chối callback SSO sai mà không tạo phiên', async ({ page }) => {
  await test.step('Mở callback sai state và code, rồi kiểm tra thông báo lỗi', async () => {
    await page.goto('/api/auth/sso/callback?state=bad-state&code=bad-code');
    await expect(page).toHaveURL(/\/login\?error=sso$/);
  });

  await test.step('Xác nhận không có phiên ứng dụng sau callback lỗi', async () => {
    const response = await page.request.get('/api/auth/session');
    expect(response.status()).toBe(401);
  });
});
