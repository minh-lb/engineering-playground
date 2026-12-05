import { expect, test } from '@playwright/test';

test('private route, failed login, local session, and logout', async ({ page, context }) => {
  await page.goto('/dashboard');
  await expect(page).toHaveURL(/\/login(?:\?|$)/);

  await page.getByLabel('Email', { exact: true }).fill('local@playground.local');
  await page.getByLabel('Mật khẩu', { exact: true }).fill('Invalid-local-password!');
  const failed = page.waitForResponse((response) =>
    response.url().endsWith('/api/auth/login') && response.request().method() === 'POST',
  );
  await page.getByRole('button', { name: 'Đăng nhập', exact: true }).click();
  expect((await failed).status()).toBe(401);
  await expect(page).toHaveURL(/\/login(?:\?|$)/);

  await page.getByLabel('Mật khẩu', { exact: true }).fill('Playground-local-2026!');
  await page.getByRole('button', { name: 'Đăng nhập', exact: true }).click();
  await expect(page).toHaveURL(/\/dashboard$/);
  await expect(page.getByRole('heading', { name: 'Bảng điều khiển' })).toBeVisible();

  const sessionResponse = await page.request.get('/api/auth/session');
  expect(sessionResponse.status()).toBe(200);
  expect(await sessionResponse.json()).toMatchObject({ user: { email: 'local@playground.local' } });
  const session = (await context.cookies()).find((cookie) => cookie.name === 'ep_session');
  expect(session?.httpOnly).toBe(true);
  expect((await context.cookies('http://keycloak.localhost:8083')).some(
    (cookie) => cookie.name === 'ep_session',
  )).toBe(false);

  await page.reload();
  await expect(page).toHaveURL(/\/dashboard$/);
  await page.getByRole('button', { name: 'Đăng xuất' }).click();
  await expect(page).toHaveURL(/\/login(?:\?|$)/);
  const rejected = await page.request.get('/api/auth/session', {
    headers: { Cookie: `ep_session=${session?.value}` },
  });
  expect(rejected.status()).toBe(401);
});

test('Keycloak callback is browser-bound and single-use', async ({ page, context, browser }) => {
  const otherBrowser = await browser.newContext();
  let callback: string | undefined;
  let oidcCookie: string | undefined;
  let wrongBrowserRedirect: string | undefined;
  try {
    await page.route(
      (url) => url.hostname === 'keycloak.localhost' && url.pathname.endsWith('/login-actions/authenticate'),
      async (route) => {
        // Chromium resolves *.localhost by design; Playwright's Node HTTP client may not.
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
          // Let the original browser follow Keycloak's redirect only after the wrong browser tried it.
          await route.fulfill({ response: login });
        }
      },
    );
    await page.goto('/login');
    await page.getByRole('link', { name: 'Đăng nhập bằng Keycloak' }).click();
    await expect(page).toHaveURL(/^http:\/\/keycloak\.localhost:8083\/realms\/engineering-playground\//);
    await page.locator('#username').fill('sso@playground.local');
    await page.locator('#password').fill('Playground-sso-2026!');
    await page.locator('#kc-login').click();
    await expect(page).toHaveURL(/\/dashboard$/);
    await expect(page.getByRole('heading', { name: 'Bảng điều khiển' })).toBeVisible();

    const result = await page.request.get('/api/auth/session');
    expect(result.status()).toBe(200);
    expect(await result.json()).toMatchObject({ user: { email: 'sso@playground.local' } });
    if (!callback || !oidcCookie) throw new Error('Expected a Keycloak callback and browser-bound cookie');
    expect(wrongBrowserRedirect).toMatch(/\/login\?error=sso$/);
    const replay = await otherBrowser.request.get(callback, {
      headers: { Cookie: `ep_oidc=${oidcCookie}` },
      maxRedirects: 0,
    });
    expect(replay.status()).toBe(302);
    expect(replay.headers().location).toMatch(/\/login\?error=sso$/);
    const otherSession = await otherBrowser.request.get(new URL('/api/auth/session', callback).href);
    expect(otherSession.status()).toBe(401);
  } finally {
    await otherBrowser.close();
  }
});

test('invalid SSO callback is rejected without creating a session', async ({ page }) => {
  await page.goto('/api/auth/sso/callback?state=bad-state&code=bad-code');
  await expect(page).toHaveURL(/\/login\?error=sso$/);
  const result = await page.request.get('/api/auth/session');
  expect(result.status()).toBe(401);
});
