import { expect, test } from '@playwright/test';

test('Form đăng nhập chặn dữ liệu không hợp lệ và chấp nhận đúng ngưỡng', async ({ page }) => {
  const endpoint = '**/api/auth/login';
  const email = page.getByLabel(/Email/);
  const password = page.getByLabel(/Mật khẩu/);
  const submit = page.getByRole('button', { name: 'Đăng nhập', exact: true });
  const requests: Array<{ email: string; password: string }> = [];
  await page.route(endpoint, (route) => {
    requests.push(route.request().postDataJSON());
    return route.fulfill({ status: 401, json: { statusCode: 401, code: 'INVALID_CREDENTIALS', message: 'Invalid credentials' } });
  });
  await page.goto('/login');

  // Bước 1: Gửi form trống rồi thử email chỉ có khoảng trắng.
  // Mong đợi: Bắt buộc nhập email/mật khẩu, và không gửi API với dữ liệu trống.
  await test.step('1. Form trống hoặc email toàn dấu cách: hiển thị lỗi tại trường', async () => {
    await submit.click();
    await expect(page.getByText('Nhập email của bạn.', { exact: true })).toBeVisible();
    await expect(page.getByText('Nhập mật khẩu của bạn.', { exact: true })).toBeVisible();
    await email.fill('   ');
    await password.fill('Example-password!');
    await submit.click();
    await expect(page.getByText('Nhập email của bạn.', { exact: true })).toBeVisible();
    expect(requests).toHaveLength(0);
  });

  // Bước 2: Thử email thiếu @, sau đó sửa email nhưng xóa mật khẩu.
  // Mong đợi: Chặn chính xác trường sai; form không gọi API.
  await test.step('2. Email sai cú pháp hoặc thiếu mật khẩu: không gọi API', async () => {
    await email.fill('minh.example.com');
    await submit.click();
    await expect(page.getByText('Nhập địa chỉ email hợp lệ.', { exact: true })).toBeVisible();
    await email.fill('minh@example.com');
    await password.clear();
    await submit.click();
    await expect(page.getByText('Nhập mật khẩu của bạn.', { exact: true })).toBeVisible();
    expect(requests).toHaveLength(0);
  });

  // Bước 3: Nhập mật khẩu 130 byte UTF-8, rồi sửa còn đúng 128 byte và gửi bằng Enter.
  // Mong đợi: Trên ngưỡng bị chặn; đúng ngưỡng gửi đúng mật khẩu và email đã bỏ dấu cách ngoài.
  await test.step('3. Kiểm tra biên UTF-8 và chuẩn hóa email khi gửi bằng Enter', async () => {
    await email.fill('  minh@example.com  ');
    await password.fill('é'.repeat(65));
    await submit.click();
    await expect(page.getByText('Mật khẩu không được vượt quá 128 byte UTF-8.', { exact: true })).toBeVisible();
    expect(requests).toHaveLength(0);

    await password.fill('é'.repeat(64));
    await password.press('Enter');
    await expect(page.getByText('Email hoặc mật khẩu không đúng.', { exact: true })).toBeVisible();
    expect(requests).toEqual([{ email: 'minh@example.com', password: 'é'.repeat(64) }]);
    await expect(page).toHaveURL(/\/login$/);
  });
});
