import { expect, test } from '@playwright/test';

test('Trang đăng nhập bật chính sách bảo vệ của trình duyệt', async ({ page }) => {
// Bước 1: Mở trang đăng nhập và kiểm tra chính sách bảo vệ.
// Mong đợi: Trang tải thành công, không cho nhúng, không tự đoán loại nội dung, không gửi địa chỉ trang nguồn và không được lưu trong bộ nhớ đệm.
  await test.step('1. Mở trang đăng nhập và kiểm tra chính sách bảo vệ', async () => {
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
