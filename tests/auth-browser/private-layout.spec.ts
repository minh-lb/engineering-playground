import { expect, test } from '@playwright/test';

test('Trang riêng tư có đầu trang, nội dung và chân trang trên desktop và điện thoại', async ({ page, context, browser, baseURL }) => {
  // Bước 1: Mở cài đặt khi chưa đăng nhập.
  // Mong đợi: Chuyển về trang đăng nhập, không thấy email tài khoản.
  await test.step('1. Mở cài đặt khi chưa đăng nhập: bị chuyển về trang đăng nhập', async () => {
    await page.goto('/settings');
    await expect(page).toHaveURL(/\/login(?:\?|$)/);
    await expect(page.getByText('local@playground.local', { exact: true })).toHaveCount(0);
  });

  // Bước 2: Đăng nhập và mở bảng điều khiển.
  // Mong đợi: Có icon tài khoản và cờ + VI; email và mục Đăng xuất không lộ ra ngoài menu.
  await test.step('2. Đăng nhập: thấy đủ đầu trang, nội dung và chân trang', async () => {
    await page.goto('/login');
    await page.getByLabel('Email', { exact: true }).fill('local@playground.local');
    await page.getByLabel('Mật khẩu', { exact: true }).fill('Playground-local-2026!');
    await page.getByRole('button', { name: 'Đăng nhập', exact: true }).click();
    await expect(page).toHaveURL(/\/dashboard$/);
    const header = page.getByRole('banner');
    const account = header.getByRole('button', { name: 'Tài khoản' });
    await expect(account).toBeVisible();
    await expect(header.getByRole('menuitem', { name: 'Đăng xuất' })).toHaveCount(0);
    await expect(header.getByText('local@playground.local')).toBeHidden();
    await expect(header.locator('.language-flag')).toBeVisible();
    await expect(header.getByRole('combobox', { name: 'Ngôn ngữ' })).toBeVisible();
    await expect(header.locator('.language-code')).toHaveText('VI');
    await expect(page.getByRole('main').getByRole('heading', { name: 'Bảng điều khiển' })).toBeVisible();
    await expect(page.getByRole('contentinfo')).toContainText('Khu vực thực hành');
  });

  // Bước 3: Rê chuột lên icon tài khoản rồi dùng bàn phím để mở, di chuyển và đóng.
  // Mong đợi: Chỉ khi mở mới thấy thông tin và mục Đăng xuất; Escape đưa tiêu điểm về lại icon.
  await test.step('3. Mở menu tài khoản bằng chuột và bàn phím', async () => {
    const account = page.getByRole('button', { name: 'Tài khoản' });
    const menu = page.getByRole('menu', { name: 'Tài khoản' });
    const logout = menu.getByRole('menuitem', { name: 'Đăng xuất' });
    await account.hover();
    await expect(page.locator('.account-panel').getByText('Local Demo')).toBeVisible();
    await expect(page.locator('.account-panel').getByText('local@playground.local')).toBeVisible();
    await logout.hover();
    await expect(logout).toBeVisible();
    await expect(logout.locator('svg')).toBeVisible();
    await page.mouse.move(5, 180);
    await expect(menu).toBeHidden();
    await account.press('Enter');
    await expect(account).toHaveAttribute('aria-expanded', 'true');
    await expect(menu).toBeFocused();
    await page.keyboard.press('ArrowDown');
    await expect(logout).toBeFocused();
    await page.keyboard.press('Escape');
    await expect(menu).toBeHidden();
    await expect(account).toBeFocused();
  });

  // Bước 4: Đi từ Tổng quan sang Cài đặt và quay lại bằng menu đầu trang.
  // Mong đợi: Hai mục mở đúng trang, mục hiện tại được đánh dấu.
  await test.step('4. Menu dẫn đến trang thật và đánh dấu mục hiện tại', async () => {
    const navigation = page.getByRole('navigation', { name: 'Điều hướng trang riêng tư' });
    const overview = navigation.getByRole('link', { name: 'Tổng quan' });
    const settings = navigation.getByRole('link', { name: 'Cài đặt' });
    await expect(overview).toHaveAttribute('aria-current', 'page');
    await settings.click();
    await expect(page).toHaveURL(/\/settings$/);
    const main = page.getByRole('main');
    await expect(main.getByRole('heading', { name: 'Cài đặt tài khoản' })).toBeVisible();
    await expect(main.getByText('local@playground.local')).toBeVisible();
    await expect(settings).toHaveAttribute('aria-current', 'page');
    await overview.click();
    await expect(page.getByRole('heading', { name: 'Bảng điều khiển' })).toBeVisible();
  });

  // Bước 5: Thu màn hình về kích thước điện thoại.
  // Mong đợi: Các vùng chính vẫn hiển thị và trang không cuộn ngang.
  await test.step('5. Điện thoại 320px: hai hàng, mở tài khoản bằng chạm', async () => {
    const mobile = await browser.newContext({
      baseURL,
      storageState: await context.storageState(),
      viewport: { width: 320, height: 700 },
      isMobile: true,
      hasTouch: true,
    });
    try {
      const screen = await mobile.newPage();
      await screen.goto('/dashboard');
      const header = screen.getByRole('banner');
      const account = header.getByRole('button', { name: 'Tài khoản' });
      await expect(account).toBeVisible();
      await expect(screen.getByRole('main').getByRole('heading', { name: 'Bảng điều khiển' })).toBeVisible();
      await expect(screen.getByRole('contentinfo')).toBeVisible();
      const brand = await header.getByText('Playground', { exact: true }).boundingBox();
      const trigger = await account.boundingBox();
      const nav = await header.getByRole('navigation').boundingBox();
      if (!brand || !trigger || !nav) throw new Error('Không thấy đủ thành phần đầu trang');
      expect(brand.x).toBeGreaterThanOrEqual(16);
      expect(Math.abs(brand.y + brand.height / 2 - trigger.y - trigger.height / 2)).toBeLessThanOrEqual(3);
      expect(nav.y).toBeGreaterThan(trigger.y + trigger.height);
      expect(await screen.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
      await account.tap();
      await expect(screen.getByRole('menu', { name: 'Tài khoản' }).getByRole('menuitem', { name: 'Đăng xuất' })).toBeVisible();
      expect(await screen.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
    } finally {
      await mobile.close();
    }
  });
});
