import { expect, test } from '@playwright/test';

test('Chờ đăng nhập: khóa form và không tạo yêu cầu trùng', async ({ page }) => {
  const email = page.getByLabel('Email', { exact: true });
  const password = page.getByLabel('Mật khẩu', { exact: true });
  const submit = page.getByRole('button', { name: 'Đăng nhập', exact: true });
  let release!: () => void;
  const gate = new Promise<void>((resolve) => { release = resolve; });
  let calls = 0;
  await page.route('**/api/auth/login', async (route) => {
    calls += 1;
    await gate;
    await route.fulfill({ status: 401, json: { statusCode: 401, message: 'Invalid credentials' } });
  });
  try {
    // Bước 1: Giữ phản hồi sau khi gửi; thử kích hoạt lần nữa trong lúc chờ.
    // Mong đợi: Cả hai trường bị khóa; chỉ có đúng một yêu cầu được gửi.
    await test.step('1. Trong lúc chờ phản hồi, gửi lại không tạo yêu cầu thứ hai', async () => {
      await page.goto('/login');
      await email.fill('demo@example.com');
      await password.fill('Example-password!');
      await submit.click();
      await expect.poll(() => calls).toBe(1);
      await expect(email).toBeDisabled();
      await expect(password).toBeDisabled();
      await submit.evaluate((node: HTMLButtonElement) => node.click());
      await page.keyboard.press('Enter');
      expect(calls).toBe(1);
    });

    // Bước 2: Thả phản hồi lỗi kiểm soát.
    // Mong đợi: Báo lỗi, không chuyển trang, form tiếp tục nhận dữ liệu.
    await test.step('2. Phản hồi thất bại: mở lại form để thử tiếp', async () => {
      release();
      await expect(page.getByRole('main').getByRole('alert')).toHaveText('Email hoặc mật khẩu không đúng.');
      await expect(email).toBeEnabled();
      await expect(password).toBeEnabled();
      await expect(page).toHaveURL(/\/login$/);
      expect(calls).toBe(1);
    });
  } finally {
    release();
  }
});
