import { expect, test } from '@playwright/test';

test('Bảo vệ trang riêng tư, đăng nhập bằng mật khẩu và thu hồi phiên khi đăng xuất', async ({ page, context }) => {
  await test.step('1. Mở bảng điều khiển khi chưa đăng nhập. Mong đợi: về trang đăng nhập', async () => {
    await page.goto('/dashboard');
    await expect(page).toHaveURL(/\/login(?:\?|$)/);
  });

  await test.step('2. Nhập sai mật khẩu rồi bấm Đăng nhập. Mong đợi: bị từ chối và vẫn ở trang đăng nhập', async () => {
    await page.getByLabel('Email', { exact: true }).fill('local@playground.local');
    await page.getByLabel('Mật khẩu', { exact: true }).fill('Invalid-local-password!');
    const failed = page.waitForResponse((response) =>
      response.url().endsWith('/api/auth/login') && response.request().method() === 'POST',
    );
    await page.getByRole('button', { name: 'Đăng nhập', exact: true }).click();
    expect((await failed).status()).toBe(401);
    await expect(page).toHaveURL(/\/login(?:\?|$)/);
  });

  await test.step('3. Nhập đúng mật khẩu rồi bấm Đăng nhập. Mong đợi: thấy bảng điều khiển', async () => {
    await page.getByLabel('Mật khẩu', { exact: true }).fill('Playground-local-2026!');
    await page.getByRole('button', { name: 'Đăng nhập', exact: true }).click();
    await expect(page).toHaveURL(/\/dashboard$/);
    await expect(page.getByRole('heading', { name: 'Bảng điều khiển' })).toBeVisible();
  });

  const sessionCookie = await test.step('4. Kiểm tra hồ sơ và cookie của phiên vừa tạo. Mong đợi: đúng email và cookie phiên chỉ dùng trong ứng dụng', async () => {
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

  await test.step('5. Tải lại bảng điều khiển rồi đăng xuất. Mong đợi: tải lại vẫn giữ phiên, đăng xuất thu hồi phiên cũ', async () => {
    await page.reload();
    await expect(page).toHaveURL(/\/dashboard$/);
    await page.getByRole('button', { name: 'Đăng xuất' }).click();
    await expect(page).toHaveURL(/\/login(?:\?|$)/);
    const rejected = await page.request.get('/api/auth/session', {
      headers: { Cookie: `ep_session=${sessionCookie}` },
    });
    expect(rejected.status()).toBe(401);
  });
});
