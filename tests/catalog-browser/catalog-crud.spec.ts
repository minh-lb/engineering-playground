import { resolve } from 'node:path';
import { expect, test } from '@playwright/test';

const demo = process.env.CATALOG_DEMO === '1';

test.use({
  ...(demo ? {
    viewport: { width: 1120, height: 800 },
    video: { mode: 'on' as const, size: { width: 1120, height: 800 } },
    launchOptions: {
      executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE,
      slowMo: 180,
    },
  } : {}),
});

test('Quản lý danh mục, sản phẩm và nhiều ảnh từ giao diện', async ({ page }) => {
  test.setTimeout(demo ? 100_000 : 65_000);
  const marker = Date.now().toString(36).toUpperCase();
  const category = demo ? 'Thiết bị pha cà phê' : `Thiết bị pha cà phê ${marker}`;
  const product = demo ? 'Bình pha cà phê Mini' : `Bình pha cà phê Mini ${marker}`;
  const sku = `COFFEE-${marker}`;
  const nav = page.getByRole('navigation', { name: 'Điều hướng trang riêng tư' });
  const button = (name: string) => page.getByRole('button', { name, exact: true });
  const heading = (name: string) => page.getByRole('heading', { name, exact: true, level: 1 });
  const dialog = () => page.getByRole('dialog');
  const field = (name: string) => dialog().getByLabel(name, { exact: true });
  const link = (name: string) => page.getByRole('main').getByRole('link', { name, exact: true }).filter({ visible: true });
  const openNav = (name: string) => nav.getByRole('link', { name, exact: true }).click();
  const hold = async (ms = 1300) => { if (demo) await page.waitForTimeout(ms); };
  const save = async () => {
    await dialog().getByRole('button', { name: 'Lưu', exact: true }).click();
    await expect(dialog()).toBeHidden();
  };
  const confirmDelete = async () => {
    await dialog().getByRole('button', { name: 'Xóa', exact: true }).click();
  };

  // Bước 1: Đăng nhập, thêm danh mục rồi sửa mô tả.
  // Mong đợi: Danh mục xuất hiện ở danh sách; trang chi tiết hiện mô tả mới.
  await test.step('1. Tạo và cập nhật danh mục từ giao diện', async () => {
    await page.goto('/login');
    await page.getByLabel('Email', { exact: true }).fill('local@playground.local');
    await page.getByLabel('Mật khẩu', { exact: true }).fill('Playground-local-2026!');
    await button('Đăng nhập').click();
    await expect(page).toHaveURL(/\/dashboard$/);
    await openNav('Danh mục');
    await button('Thêm danh mục').click();
    await field('Tên').fill(category);
    await field('Mô tả').fill('Dụng cụ pha cà phê tại nhà.');
    await hold();
    await save();
    await link(category).click();
    await expect(page.getByRole('heading', { name: category, exact: true })).toBeVisible();
    await button('Sửa').click();
    await field('Mô tả').fill('Dụng cụ pha cà phê tại nhà, dễ vệ sinh.');
    await save();
    await expect(page.getByText('Dụng cụ pha cà phê tại nhà, dễ vệ sinh.')).toBeVisible();
  });

  // Bước 2: Tạo sản phẩm thuộc danh mục vừa thêm, sau đó sửa giá.
  // Mong đợi: SKU, danh mục và giá hiển thị chính xác.
  await test.step('2. Tạo sản phẩm và kiểm tra thay đổi giá trên trang chi tiết', async () => {
    await openNav('Sản phẩm');
    await button('Thêm sản phẩm').click();
    await field('Tên').fill(product);
    await field('SKU').fill(sku);
    await dialog().getByRole('combobox', { name: 'Danh mục' }).click();
    await page.getByText(category, { exact: true }).last().click();
    await field('Mô tả').fill('Bình nhỏ gọn cho hai tách, dùng tại nhà.');
    await field('Giá').fill('249000.50');
    await hold();
    await save();
    await link(product).click();
    await expect(heading(product)).toBeVisible();
    await expect(page.getByRole('region', { name: 'Sản phẩm', exact: true }).getByText(sku, { exact: true })).toBeVisible();
    await button('Sửa').click();
    await field('Giá').fill('239000.50');
    await save();
    await expect(page.getByText('239000.50', { exact: true })).toBeVisible();
    await expect(link(category)).toBeVisible();
  });

  // Bước 3: Tải hai ảnh, chọn ảnh thứ hai và quay về danh sách sản phẩm.
  // Mong đợi: Thấy ảnh xem trước, ảnh tải thành công; ảnh đại diện mới hiển thị trong danh sách.
  await test.step('3. Xem trước hai ảnh, tải lên và xác nhận ảnh đại diện ở danh sách', async () => {
    await page.getByLabel('Ảnh sản phẩm', { exact: true }).setInputFiles([
      resolve(__dirname, 'fixtures/teal.png'), resolve(__dirname, 'fixtures/amber.png'),
    ]);
    await expect(page.getByRole('img', { name: 'Xem trước: teal.png' })).toBeVisible();
    await expect(page.getByRole('img', { name: 'Xem trước: amber.png' })).toBeVisible();
    if (demo) await page.getByRole('button', { name: 'Tải ảnh lên', exact: true }).scrollIntoViewIfNeeded();
    await hold();
    await button('Tải ảnh lên').click();
    const alternate = page.getByRole('listitem').filter({ has: button('Đặt làm ảnh đại diện') });
    const selected = alternate.getByRole('img');
    await expect(selected).toBeVisible();
    const selectedSrc = await selected.getAttribute('src');
    expect(selectedSrc).toMatch(/\/api\/catalog\/products\/.+\/images\/.+\/content$/);
    await alternate.getByRole('button', { name: 'Đặt làm ảnh đại diện' }).click();
    const selectedCard = page.getByRole('listitem').filter({ has: page.locator(`img[src="${selectedSrc}"]`) });
    await expect(selectedCard.getByText('Ảnh đại diện', { exact: true })).toBeVisible();
    await hold();
    await openNav('Sản phẩm');
    const thumbnail = page.getByRole('img', { name: `Ảnh đại diện: ${product}`, exact: true });
    await expect(thumbnail).toHaveAttribute('src', selectedSrc!);
    await expect.poll(() => thumbnail.evaluate((img: HTMLImageElement) => img.complete && img.naturalWidth > 0)).toBe(true);
    await hold();
  });

  // Bước 4: Thử xóa danh mục đang dùng.
  // Mong đợi: Hộp thoại báo lý do, danh mục không bị xóa.
  await test.step('4. Không thể xóa danh mục khi vẫn có sản phẩm tham chiếu', async () => {
    await openNav('Danh mục');
    await link(category).click();
    await expect(heading(category)).toBeVisible();
    await button('Xóa').click();
    await confirmDelete();
    await expect(dialog().getByRole('alert')).toContainText(/sản phẩm/i);
    await hold(1700);
    await dialog().getByRole('button', { name: 'Hủy', exact: true }).click();
    await expect(page.getByRole('heading', { name: category, exact: true })).toBeVisible();
  });

  // Bước 5: Xóa ảnh, xóa sản phẩm rồi xóa danh mục.
  // Mong đợi: Ảnh còn lại trở thành đại diện; dữ liệu đã xóa không còn trong các danh sách.
  await test.step('5. Xóa một ảnh rồi xóa sản phẩm và danh mục', async () => {
    await openNav('Sản phẩm');
    await link(product).click();
    await expect(heading(product)).toBeVisible();
    const primary = page.getByRole('listitem').filter({ has: page.getByText('Ảnh đại diện', { exact: true }) });
    await primary.getByRole('button', { name: 'Xóa ảnh', exact: true }).click();
    await confirmDelete();
    await expect(dialog()).toBeHidden();
    await expect(page.getByRole('button', { name: 'Xóa ảnh', exact: true })).toHaveCount(1);
    await expect(page.getByText('Ảnh đại diện', { exact: true })).toBeVisible();
    await button('Xóa').click();
    await hold();
    await confirmDelete();
    await expect(page).toHaveURL(/\/products$/);
    await expect(link(product)).toHaveCount(0);
    await openNav('Danh mục');
    await link(category).click();
    await expect(heading(category)).toBeVisible();
    await button('Xóa').click();
    await confirmDelete();
    await expect(page).toHaveURL(/\/categories$/);
    await expect(link(category)).toHaveCount(0);
    await hold();
  });
});
