import { expect, test, type Page } from '@playwright/test';

const localEmail = 'local@playground.local';

async function signInWithPassword(page: Page) {
  await page.goto('/login');
  await page.getByLabel('Email', { exact: true }).fill(localEmail);
  await page.getByLabel('Mật khẩu', { exact: true }).fill('Playground-local-2026!');
  await page.getByRole('button', { name: 'Đăng nhập', exact: true }).click();
  await expect(page).toHaveURL(/\/dashboard$/);
}

test('Ngôn ngữ đã lưu theo tài khoản và không ảnh hưởng tài khoản khác', async ({ page, browser, baseURL }) => {
  test.setTimeout(75_000);
  if (!baseURL) throw new Error('Thiếu địa chỉ ứng dụng để chạy E2E');
  const otherBrowser = await browser.newContext({ baseURL });
  const ssoBrowser = await browser.newContext({ baseURL });
  let updated = false;

  try {
    // Bước 1: Đăng nhập bằng tài khoản demo mới hoặc đã đặt về tiếng Việt.
    // Mong đợi: Hiển thị bảng điều khiển tiếng Việt.
    await test.step('1. Đăng nhập: ứng dụng mặc định dùng tiếng Việt', async () => {
      await signInWithPassword(page);
      await expect(page.getByRole('heading', { name: 'Bảng điều khiển' })).toBeVisible();
    });

    // Bước 2: Lần đổi ngôn ngữ đầu tiên gặp lỗi dịch vụ.
    // Mong đợi: UI báo lỗi, không đổi cờ/ngôn ngữ và vẫn có thể chọn lại.
    await test.step('2. Không lưu được ngôn ngữ: giữ tiếng Việt và cho thử lại', async () => {
      await page.route('**/api/auth/preferences', (route) =>
        route.fulfill({ status: 503, json: { statusCode: 503, message: 'Unavailable' } }),
      { times: 1 });
      const selector = page.getByRole('combobox', { name: 'Ngôn ngữ' });
      await selector.selectOption('en');
      await expect(page.getByRole('banner').getByRole('alert')).toHaveText('Không thể lưu ngôn ngữ. Vui lòng thử lại.');
      await expect(selector).toHaveValue('vi');
      await expect(selector).toBeEnabled();
      await expect(page.getByRole('heading', { name: 'Bảng điều khiển' })).toBeVisible();
      const session = await page.request.get('/api/auth/session');
      expect(await session.json()).toMatchObject({ user: { preferredLocale: 'vi' } });
    });

    // Bước 3: Chọn English rồi tải lại trang.
    // Mong đợi: Trang chuyển sang tiếng Anh; phiên trả đúng lựa chọn đã lưu.
    await test.step('3. Đổi sang tiếng Anh và tải lại: lựa chọn vẫn còn', async () => {
      const saved = page.waitForResponse((response) =>
        response.url().endsWith('/api/auth/preferences') &&
        response.request().method() === 'PATCH',
      );
      await page.getByRole('combobox', { name: 'Ngôn ngữ' }).selectOption('en');
      const response = await saved;
      if (response.ok()) updated = true;
      expect(response.status()).toBe(200);
      expect(response.headers()['content-language']).toBe('en');
      await expect(page.getByRole('heading', { name: 'Dashboard' })).toBeVisible();
      await page.reload();
      await expect(page.getByRole('heading', { name: 'Dashboard' })).toBeVisible();
      const session = await page.request.get('/api/auth/session');
      expect(session.status()).toBe(200);
      expect(await session.json()).toMatchObject({ user: { preferredLocale: 'en' } });
    });

    // Bước 4: Đăng nhập lại cùng tài khoản trên trình duyệt không có cookie cũ.
    // Mong đợi: Bảng điều khiển vẫn là tiếng Anh, không phụ thuộc thiết bị.
    await test.step('4. Đăng nhập lại trên trình duyệt mới: nhận tiếng Anh đã lưu', async () => {
      const fresh = await otherBrowser.newPage();
      await signInWithPassword(fresh);
      await expect(fresh.getByRole('heading', { name: 'Dashboard' })).toBeVisible();
    });

    // Bước 5: Đăng nhập tài khoản demo Keycloak là một người dùng khác.
    // Mong đợi: Người dùng này vẫn có tiếng Việt mặc định.
    await test.step('5. Đăng nhập người dùng khác bằng Keycloak: vẫn dùng tiếng Việt', async () => {
      const sso = await ssoBrowser.newPage();
      await sso.goto('/login');
      await sso.getByRole('link', { name: 'Đăng nhập bằng Keycloak' }).click();
      await sso.locator('#username').fill('sso@playground.local');
      await sso.locator('#password').fill('Playground-sso-2026!');
      await sso.locator('#kc-login').click();
      await expect(sso.getByRole('heading', { name: 'Bảng điều khiển' })).toBeVisible();
      const response = await sso.request.get('/api/auth/session');
      expect(response.status()).toBe(200);
      expect(await response.json()).toMatchObject({
        user: { email: 'sso@playground.local', preferredLocale: 'vi' },
      });
    });
  } finally {
    try {
      if (updated) {
        const restored = await page.request.patch('/api/auth/preferences', {
          headers: { Origin: new URL(baseURL).origin },
          data: { locale: 'vi' },
        });
        expect(restored.ok()).toBe(true);
      }
    } finally {
      await Promise.all([otherBrowser.close(), ssoBrowser.close()]);
    }
  }
});
