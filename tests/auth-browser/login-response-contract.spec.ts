import { expect, test } from '@playwright/test';

test('Đăng nhập không chấp nhận phản hồi thiếu hồ sơ và cho phép thử lại', async ({ page }) => {
  const loginApi = '**/api/auth/login';
  const button = page.getByRole('button', { name: 'Đăng nhập', exact: true });

  // Bước 1: Giả lập API trả thành công nhưng thiếu hồ sơ hợp lệ.
  // Mong đợi: Vẫn ở trang đăng nhập và thấy thông báo tạm thời không khả dụng.
  await test.step('1. Phản hồi sai cấu trúc: không mở trang riêng tư', async () => {
    await page.route(loginApi, (route) => route.fulfill({ status: 200, json: { user: null } }));
    await page.goto('/login');
    await page.getByLabel('Email', { exact: true }).fill('local@playground.local');
    await page.getByLabel('Mật khẩu', { exact: true }).fill('Playground-local-2026!');
    await button.click();
    await expect(page.getByText('Dịch vụ đăng nhập tạm thời không khả dụng.', { exact: false })).toBeVisible();
    await expect(page).toHaveURL(/\/login(?:\?|$)/);
  });

  // Bước 2: Bỏ giả lập và gửi lại thông tin hợp lệ tới backend thật.
  // Mong đợi: Đăng nhập thành công và thấy bảng điều khiển.
  await test.step('2. Thử lại với backend thật: mở bảng điều khiển', async () => {
    await page.unroute(loginApi);
    await button.click();
    await expect(page.getByRole('heading', { name: 'Bảng điều khiển' })).toBeVisible();
    await expect(page).toHaveURL(/\/dashboard$/);
  });
});
