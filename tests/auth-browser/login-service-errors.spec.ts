import { expect, test } from '@playwright/test';

test('Đăng nhập hiển thị đúng lỗi API và cho phép thử lại', async ({ page }) => {
  const input = page.getByLabel('Mật khẩu', { exact: true });
  const submit = page.getByRole('button', { name: 'Đăng nhập', exact: true });
  const endpoint = '**/api/auth/login';
  await page.goto('/login');
  await page.getByLabel('Email', { exact: true }).fill('demo@example.com');
  await input.fill('Example-password!');

  // Bước 1: Lần lượt trả lỗi dữ liệu, từ chối yêu cầu, giới hạn và dịch vụ.
  // Mong đợi: Mỗi lỗi có thông báo đúng; form luôn mở lại để thử tiếp.
  for (const [n, status, message] of [
    [1, 400, 'Email hoặc mật khẩu không đúng định dạng.'],
    [2, 403, 'Không thể gửi yêu cầu. Hãy mở lại trang đăng nhập rồi thử lại.'],
    [3, 429, 'Bạn đã thử quá nhiều lần. Vui lòng đợi rồi thử lại.'],
    [4, 503, 'Dịch vụ đăng nhập tạm thời không khả dụng. Vui lòng thử lại.'],
  ] as const) {
    await test.step(`${n}. API trả HTTP ${status}: hiển thị đúng lỗi và cho phép thử lại`, async () => {
      await page.route(endpoint, (route) => route.fulfill({ status, json: { statusCode: status, message: 'Test' } }), { times: 1 });
      const response = page.waitForResponse((result) => result.url().endsWith('/api/auth/login'));
      await submit.click();
      expect((await response).status()).toBe(status);
      await expect(page.getByRole('main').getByRole('alert')).toHaveText(message);
      await expect(input).toBeEnabled();
      await expect(page).toHaveURL(/\/login$/);
    });
  }

  // Bước 5: Giả lập mất mạng khi đang gửi.
  // Mong đợi: Thông báo dịch vụ không khả dụng; không tự gửi lại hoặc rời form.
  await test.step('5. Mất mạng: form không chuyển trang và vẫn có thể thử lại', async () => {
    await page.route(endpoint, (route) => route.abort('failed'), { times: 1 });
    const failed = page.waitForEvent('requestfailed', { predicate: (request) => request.url().endsWith('/api/auth/login') });
    await submit.click();
    await failed;
    await expect(input).toBeEnabled();
    await expect(page.getByRole('main').getByRole('alert')).toHaveText('Dịch vụ đăng nhập tạm thời không khả dụng. Vui lòng thử lại.');
    await expect(page).toHaveURL(/\/login$/);
  });
});
