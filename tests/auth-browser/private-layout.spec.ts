import { expect, test } from '@playwright/test';

test('Trang riêng tư có đầu trang, nội dung và chân trang trên desktop và điện thoại', async ({ page }) => {
  // Bước 1: Đăng nhập và mở bảng điều khiển.
  // Mong đợi: Đầu trang có tài khoản và nút Đăng xuất; nội dung và chân trang hiện rõ.
  await test.step('1. Đăng nhập: thấy đủ đầu trang, nội dung và chân trang', async () => {
    await page.goto('/login');
    await page.getByLabel('Email', { exact: true }).fill('local@playground.local');
    await page.getByLabel('Mật khẩu', { exact: true }).fill('Playground-local-2026!');
    await page.getByRole('button', { name: 'Đăng nhập', exact: true }).click();
    await expect(page).toHaveURL(/\/dashboard$/);
    const header = page.getByRole('banner');
    await expect(header.getByText('local@playground.local')).toBeVisible();
    await expect(header.getByRole('button', { name: 'Đăng xuất' })).toBeVisible();
    await expect(header.getByRole('combobox', { name: 'Ngôn ngữ' })).toBeVisible();
    await expect(page.getByRole('main').getByRole('heading', { name: 'Bảng điều khiển' })).toBeVisible();
    await expect(page.getByRole('contentinfo')).toContainText('Khu vực thực hành');
  });

  // Bước 2: Thu màn hình về kích thước điện thoại.
  // Mong đợi: Các vùng chính vẫn hiển thị và trang không cuộn ngang.
  await test.step('2. Thu chiều rộng xuống 320px: không tràn ngang', async () => {
    await page.setViewportSize({ width: 320, height: 700 });
    await expect(page.getByRole('banner').getByRole('button', { name: 'Đăng xuất' })).toBeVisible();
    await expect(page.getByRole('main').getByRole('heading', { name: 'Bảng điều khiển' })).toBeVisible();
    await expect(page.getByRole('contentinfo')).toBeVisible();
    const brand = await page.getByRole('banner').getByText('Engineering Playground').boundingBox();
    expect(brand?.x).toBeGreaterThanOrEqual(16);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
  });
});
