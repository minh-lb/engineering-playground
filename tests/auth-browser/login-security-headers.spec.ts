import { expect, test } from '@playwright/test';

test('Trang đăng nhập bật chính sách bảo vệ của trình duyệt', async ({ page }) => {
  await test.step('1. Mở trang đăng nhập và kiểm tra chính sách bảo vệ. Mong đợi: trang tải được, có header bảo vệ và không lưu đệm', async () => {
    const response = await page.goto('/login');
    expect(response?.ok()).toBe(true);
    const headers = response?.headers();
    expect(headers?.['content-security-policy']).toMatch(/frame-ancestors 'none'/);
    expect(headers?.['x-frame-options']).toBe('DENY');
    expect(headers?.['x-content-type-options']).toBe('nosniff');
    expect(headers?.['referrer-policy']).toBe('no-referrer');
    expect(headers?.['cache-control']).toMatch(/no-store/);
  });
});
