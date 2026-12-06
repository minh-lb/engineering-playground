import { expect, test } from '@playwright/test';

test('Màn hình đăng nhập và thông báo lỗi hỗ trợ tiếng Việt và tiếng Anh', async ({ page, baseURL }) => {
  if (!baseURL) throw new Error('Thiếu địa chỉ ứng dụng để chạy E2E');
  const origin = new URL(baseURL).origin;

  // Bước 1: Mở trang đăng nhập rồi chuyển sang English.
  // Mong đợi: Ban đầu có nút Đăng nhập; sau khi chuyển có nút Sign in.
  await test.step('1. Chuyển ngôn ngữ của khách: giao diện từ tiếng Việt sang tiếng Anh', async () => {
    await page.goto('/login');
    await expect(page.getByRole('button', { name: 'Đăng nhập', exact: true })).toBeVisible();
    await page.getByRole('combobox', { name: 'Ngôn ngữ' }).selectOption('en');
    await expect(page.getByRole('button', { name: 'Sign in', exact: true })).toBeVisible();
  });

  // Bước 2: Gửi mật khẩu sai một lần cho mỗi ngôn ngữ.
  // Mong đợi: Cả hai trả HTTP 401 và cùng mã lỗi, nhưng thông báo khác ngôn ngữ.
  await test.step('2. Nhập sai mật khẩu: cùng mã lỗi nhưng thông báo theo ngôn ngữ yêu cầu', async () => {
    const messages: string[] = [];
    for (const locale of ['vi', 'en']) {
      const response = await page.request.post('/api/auth/login', {
        headers: { Origin: origin, 'Accept-Language': locale },
        data: { email: 'local@playground.local', password: 'Invalid-local-password!' },
      });
      expect(response.status()).toBe(401);
      expect(response.headers()['content-language']).toBe(locale);
      const body = await response.json();
      expect(body).toMatchObject({ code: 'INVALID_CREDENTIALS', message: expect.any(String) });
      expect(body.message.trim()).not.toBe('');
      messages.push(body.message);
    }
    expect(messages[0]).not.toBe(messages[1]);
  });
});
