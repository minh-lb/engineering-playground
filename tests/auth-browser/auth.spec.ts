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

test('Bảo vệ trang riêng tư, đăng nhập bằng mật khẩu và thu hồi phiên khi đăng xuất', async ({ page, context }) => {
  await test.step('Chuyển khách chưa đăng nhập về trang đăng nhập', async () => {
    await page.goto('/dashboard');
    await expect(page).toHaveURL(/\/login(?:\?|$)/);
  });

  await test.step('Từ chối mật khẩu sai và giữ người dùng ở trang đăng nhập', async () => {
    await page.getByLabel('Email', { exact: true }).fill('local@playground.local');
    await page.getByLabel('Mật khẩu', { exact: true }).fill('Invalid-local-password!');
    const failed = page.waitForResponse((response) =>
      response.url().endsWith('/api/auth/login') && response.request().method() === 'POST',
    );
    await page.getByRole('button', { name: 'Đăng nhập', exact: true }).click();
    expect((await failed).status()).toBe(401);
    await expect(page).toHaveURL(/\/login(?:\?|$)/);
  });

  await test.step('Mở bảng điều khiển sau khi nhập đúng mật khẩu', async () => {
    await page.getByLabel('Mật khẩu', { exact: true }).fill('Playground-local-2026!');
    await page.getByRole('button', { name: 'Đăng nhập', exact: true }).click();
    await expect(page).toHaveURL(/\/dashboard$/);
    await expect(page.getByRole('heading', { name: 'Bảng điều khiển' })).toBeVisible();
  });

  const sessionCookie = await test.step('Xác nhận đúng hồ sơ và cookie phiên không gửi sang Keycloak', async () => {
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

  await test.step('Giữ phiên khi tải lại và từ chối cookie cũ sau khi đăng xuất', async () => {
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

test('Callback Keycloak chỉ dùng một lần, đúng trình duyệt và đăng nhập lại giữ nguyên hồ sơ', async ({ page, context, browser, baseURL }) => {
  const otherBrowser = await browser.newContext({ baseURL });
  let callback: string | undefined;
  let oidcCookie: string | undefined;
  let wrongBrowserRedirect: string | undefined;
  try {
    await test.step('Giữ điều hướng Keycloak để thử callback từ trình duyệt khác trước', async () => {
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

    const firstUser = await test.step('Cho trình duyệt ban đầu vào bảng điều khiển với đúng hồ sơ SSO', async () => {
      await signInAtKeycloak(page);
      expect(wrongBrowserRedirect).toMatch(/\/login\?error=sso$/);
      return getSsoUser(page);
    });

    await test.step('Từ chối phát lại callback đã dùng, kể cả khi có cookie tạm ban đầu', async () => {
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

    await test.step('Đăng nhập SSO trên trình duyệt khác và nhận lại cùng ID người dùng', async () => {
      const otherPage = await otherBrowser.newPage();
      await signInAtKeycloak(otherPage);
      expect((await getSsoUser(otherPage)).id).toBe(firstUser.id);
    });
  } finally {
    await otherBrowser.close();
  }
});

test('Trang đăng nhập bật chính sách bảo vệ của trình duyệt', async ({ page }) => {
  await test.step('Xác nhận các header bảo vệ và không cache trang đăng nhập', async () => {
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

test('Từ chối callback SSO sai mà không tạo phiên', async ({ page }) => {
  await test.step('Mở callback sai state và code, rồi kiểm tra thông báo lỗi', async () => {
    await page.goto('/api/auth/sso/callback?state=bad-state&code=bad-code');
    await expect(page).toHaveURL(/\/login\?error=sso$/);
  });

  await test.step('Xác nhận không có phiên ứng dụng sau callback lỗi', async () => {
    const response = await page.request.get('/api/auth/session');
    expect(response.status()).toBe(401);
  });
});
