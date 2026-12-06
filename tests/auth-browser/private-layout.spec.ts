import { expect, test } from '@playwright/test';

test('Trang riêng tư có đầu trang, nội dung và chân trang trên desktop và điện thoại', async ({ page }) => {
  // Bước 1: Mở cài đặt khi chưa đăng nhập.
  // Mong đợi: Chuyển về trang đăng nhập, không thấy email tài khoản.
  await test.step('1. Mở cài đặt khi chưa đăng nhập: bị chuyển về trang đăng nhập', async () => {
    await page.goto('/settings');
    await expect(page).toHaveURL(/\/login(?:\?|$)/);
    await expect(page.getByText('local@playground.local', { exact: true })).toHaveCount(0);
  });

  // Bước 2: Đăng nhập và mở bảng điều khiển.
  // Mong đợi: Đầu trang có tài khoản và nút Đăng xuất; nội dung và chân trang hiện rõ.
  await test.step('2. Đăng nhập: thấy đủ đầu trang, nội dung và chân trang', async () => {
    await page.goto('/login');
    await page.getByLabel('Email', { exact: true }).fill('local@playground.local');
    await page.getByLabel('Mật khẩu', { exact: true }).fill('Playground-local-2026!');
    await page.getByRole('button', { name: 'Đăng nhập', exact: true }).click();
    await expect(page).toHaveURL(/\/dashboard$/);
    const header = page.getByRole('banner');
    await expect(header.getByText('local@playground.local')).toBeVisible();
    const logout = header.getByRole('button', { name: 'Đăng xuất' });
    await expect(logout).toBeVisible();
    await expect(logout.locator('svg')).toBeVisible();
    await expect(logout).not.toContainText('Đăng xuất');
    await expect(header.locator('.language-flag')).toBeVisible();
    await expect(header.getByRole('combobox', { name: 'Ngôn ngữ' })).toBeVisible();
    await expect(page.getByRole('main').getByRole('heading', { name: 'Bảng điều khiển' })).toBeVisible();
    await expect(page.getByRole('contentinfo')).toContainText('Khu vực thực hành');
  });

  // Bước 3: Đi từ Tổng quan sang Cài đặt và quay lại bằng menu đầu trang.
  // Mong đợi: Hai mục mở đúng trang, mục hiện tại được đánh dấu.
  await test.step('3. Menu dẫn đến trang thật và đánh dấu mục hiện tại', async () => {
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

  // Bước 4: Thu màn hình về kích thước điện thoại.
  // Mong đợi: Các vùng chính vẫn hiển thị và trang không cuộn ngang.
  await test.step('4. Thu chiều rộng xuống 320px: không tràn ngang', async () => {
    await page.setViewportSize({ width: 320, height: 700 });
    await expect(page.getByRole('banner').getByRole('button', { name: 'Đăng xuất' })).toBeVisible();
    await expect(page.getByRole('main').getByRole('heading', { name: 'Bảng điều khiển' })).toBeVisible();
    await expect(page.getByRole('contentinfo')).toBeVisible();
    const brand = await page.getByRole('banner').getByText('Engineering Playground').boundingBox();
    expect(brand?.x).toBeGreaterThanOrEqual(16);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
  });
});
