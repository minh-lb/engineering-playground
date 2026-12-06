import { expect, test, type Page } from '@playwright/test';

const keycloakLoginUrl = /^http:\/\/keycloak\.localhost:8083\/realms\/engineering-playground\//;
const ssoEmail = 'sso@playground.local';

async function signInAtKeycloak(page: Page) {
  await page.goto('/login');
  await page.getByRole('link', { name: 'Đăng nhập bằng Keycloak' }).click();
  await expect(page).toHaveURL(keycloakLoginUrl);
  await page.locator('#username').fill(ssoEmail);
  await page.locator('#password').fill('Playground-sso-2026!');
  await page.locator('#kc-login').click();
  await expect(page).toHaveURL(/\/dashboard$/);
  await expect(page.getByRole('heading', { name: 'Bảng điều khiển' })).toBeVisible();
}

async function getSsoUser(page: Page) {
  const response = await page.request.get('/api/auth/session');
  expect(response.status()).toBe(200);
  const { user } = await response.json();
  expect(user).toMatchObject({
    id: expect.any(String),
    email: ssoEmail,
    displayName: 'SSO Demo',
  });
  return user as { id: string };
}

test('Callback Keycloak chỉ dùng một lần, đúng trình duyệt và đăng nhập lại giữ nguyên hồ sơ', async ({ page, context, browser, baseURL }) => {
  const otherBrowser = await browser.newContext({ baseURL });
  let callback: string | undefined;
  let oidcCookie: string | undefined;
  let wrongBrowserRedirect: string | undefined;
  try {
// Bước 1: Chuẩn bị giữ lượt chuyển hướng từ Keycloak.
// Mong đợi: Lượt chuyển hướng được giữ lại để trình duyệt khác thử trước; kết quả được kiểm tra ở bước 2.
    await test.step('1. Chuẩn bị giữ lượt chuyển hướng từ Keycloak', async () => {
      await page.route(
        (url) => url.hostname === 'keycloak.localhost' && url.pathname.endsWith('/login-actions/authenticate'),
        async (route) => {
          // Chromium tự phân giải *.localhost; máy khách HTTP của Node có thể không phân giải được.
          const publicUrl = new URL(route.request().url());
          const loopbackUrl = new URL(publicUrl);
          loopbackUrl.hostname = '127.0.0.1';
          const login = await route.fetch({
            url: loopbackUrl.href,
            headers: { ...(await route.request().allHeaders()), host: publicUrl.host },
            maxRedirects: 0,
          });
          try {
            const target = login.headers().location;
            if (target) {
              callback = new URL(target, route.request().url()).href;
              oidcCookie = (await context.cookies(callback))
                .find((cookie) => cookie.name === 'ep_oidc')?.value;
              const rejected = await otherBrowser.request.get(callback, { maxRedirects: 0 });
              wrongBrowserRedirect = rejected.headers().location;
            }
          } finally {
            // Chỉ cho trình duyệt ban đầu tiếp tục sau khi trình duyệt khác đã thử callback.
            await route.fulfill({ response: login });
          }
        },
      );
    });

// Bước 2: Đăng nhập Keycloak trong trình duyệt ban đầu.
// Mong đợi: Trình duyệt khác bị chuyển về trang báo lỗi SSO. Trình duyệt ban đầu vào bảng điều khiển và nhận đúng hồ sơ SSO.
    const firstUser = await test.step('2. Đăng nhập Keycloak trong trình duyệt ban đầu', async () => {
      await signInAtKeycloak(page);
      expect(wrongBrowserRedirect).toMatch(/\/login\?error=sso$/);
      return getSsoUser(page);
    });

// Bước 3: Dùng lại liên kết trả về từ Keycloak đã được xử lý.
// Mong đợi: Ứng dụng từ chối, kể cả khi có cookie tạm ban đầu. Trình duyệt khác vẫn chưa có phiên (HTTP 401).
    await test.step('3. Dùng lại liên kết trả về từ Keycloak đã được xử lý', async () => {
      if (!callback || !oidcCookie) throw new Error('Không tìm thấy callback Keycloak hoặc cookie tạm');
      const replay = await otherBrowser.request.get(callback, {
        headers: { Cookie: `ep_oidc=${oidcCookie}` },
        maxRedirects: 0,
      });
      expect(replay.status()).toBe(302);
      expect(replay.headers().location).toMatch(/\/login\?error=sso$/);
      const otherSession = await otherBrowser.request.get(new URL('/api/auth/session', callback).href);
      expect(otherSession.status()).toBe(401);
    });

// Bước 4: Đăng nhập Keycloak trong phiên trình duyệt khác.
// Mong đợi: Vào được bảng điều khiển và nhận lại cùng ID người dùng.
    await test.step('4. Đăng nhập Keycloak trong phiên trình duyệt khác', async () => {
      const otherPage = await otherBrowser.newPage();
      await signInAtKeycloak(otherPage);
      expect((await getSsoUser(otherPage)).id).toBe(firstUser.id);
    });
  } finally {
    await otherBrowser.close();
  }
});
