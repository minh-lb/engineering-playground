import { expect, test } from '@playwright/test';

test('Bảo vệ trang riêng tư, đăng nhập bằng mật khẩu và thu hồi phiên khi đăng xuất', async ({ page, context }) => {
// Bước 1: Mở bảng điều khiển khi chưa đăng nhập.
// Mong đợi: Chuyển về trang đăng nhập (`/login`).
  await test.step('1. Mở bảng điều khiển khi chưa đăng nhập', async () => {
    await page.goto('/dashboard');
    await expect(page).toHaveURL(/\/login(?:\?|$)/);
  });

// Bước 2: Nhập sai mật khẩu rồi bấm Đăng nhập.
// Mong đợi: Ứng dụng từ chối (HTTP 401) và vẫn ở trang đăng nhập.
  await test.step('2. Nhập sai mật khẩu rồi bấm Đăng nhập', async () => {
    await page.getByLabel('Email', { exact: true }).fill('local@playground.local');
    await page.getByLabel('Mật khẩu', { exact: true }).fill('Invalid-local-password!');
    const failed = page.waitForResponse((response) =>
      response.url().endsWith('/api/auth/login') && response.request().method() === 'POST',
    );
    await page.getByRole('button', { name: 'Đăng nhập', exact: true }).click();
    expect((await failed).status()).toBe(401);
    await expect(page).toHaveURL(/\/login(?:\?|$)/);
  });

// Bước 3: Nhập đúng mật khẩu rồi bấm Đăng nhập.
// Mong đợi: Mở `/dashboard` và thấy tiêu đề Bảng điều khiển.
  await test.step('3. Nhập đúng mật khẩu rồi bấm Đăng nhập', async () => {
    await page.getByLabel('Mật khẩu', { exact: true }).fill('Playground-local-2026!');
    await page.getByRole('button', { name: 'Đăng nhập', exact: true }).click();
    await expect(page).toHaveURL(/\/dashboard$/);
    await expect(page.getByRole('heading', { name: 'Bảng điều khiển' })).toBeVisible();
  });

// Bước 4: Kiểm tra hồ sơ và cookie của phiên vừa tạo.
// Mong đợi: API trả đúng email. Cookie không đọc được bằng JavaScript và không được gửi sang Keycloak.
  const sessionCookie = await test.step('4. Kiểm tra hồ sơ và cookie của phiên vừa tạo', async () => {
    const response = await page.request.get('/api/auth/session');
    expect(response.status()).toBe(200);
    expect(await response.json()).toMatchObject({ user: { email: 'local@playground.local' } });
    const session = (await context.cookies()).find((cookie) => cookie.name === 'ep_session');
    if (!session) throw new Error('Không tìm thấy cookie phiên');
    expect(session.httpOnly).toBe(true);
    expect((await context.cookies('http://keycloak.localhost:8083')).some(
      (cookie) => cookie.name === 'ep_session',
    )).toBe(false);
    return session.value;
  });

// Bước 5: Tải lại bảng điều khiển rồi đăng xuất.
// Mong đợi: Tải lại vẫn vào được bảng điều khiển. Đăng xuất đưa về `/login`; cookie phiên cũ bị từ chối (HTTP 401).
  await test.step('5. Tải lại bảng điều khiển rồi đăng xuất', async () => {
    await page.reload();
    await expect(page).toHaveURL(/\/dashboard$/);
    await page.getByRole('button', { name: 'Tài khoản' }).press('Enter');
    await page.getByRole('menu', { name: 'Tài khoản' }).getByRole('menuitem', { name: 'Đăng xuất' }).click();
    await expect(page).toHaveURL(/\/login(?:\?|$)/);
    const rejected = await page.request.get('/api/auth/session', {
      headers: { Cookie: `ep_session=${sessionCookie}` },
    });
    expect(rejected.status()).toBe(401);
  });
});
