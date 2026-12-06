import { resolve } from 'node:path';
import { expect } from '@playwright/test';
import { test } from './catalog-test';

const demo = process.env.CATALOG_DEMO === '1';

test.use({
  actionTimeout: 15_000,
  navigationTimeout: 20_000,
  ...(demo ? {
    viewport: { width: 1120, height: 800 },
    video: { mode: 'on' as const, size: { width: 1120, height: 800 } },
    launchOptions: {
      executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE,
      slowMo: 180,
    },
  } : {}),
});

test('Quản lý danh mục, sản phẩm và nhiều ảnh từ bảng và modal', async ({ page }) => {
  test.setTimeout(100_000); // Includes cold route compilation in Compose.
  const marker = Date.now().toString(36).toUpperCase();
  const category = demo ? 'Thiết bị pha cà phê' : `Thiết bị pha cà phê ${marker}`;
  const product = demo ? 'Bình pha cà phê Mini' : `Bình pha cà phê Mini ${marker}`;
  const sku = `COFFEE-${marker}`;
  const nav = page.getByRole('navigation', { name: 'Điều hướng trang riêng tư' });
  const button = (name: string) => page.getByRole('button', { name, exact: true });
  const modal = (name: string) => page.getByRole('dialog', { name, exact: true });
  const productDetail = modal('Chi tiết sản phẩm');
  const categoryDetail = modal('Chi tiết danh mục');
  const row = (name: string) => page.getByRole('table').getByRole('row').filter({
    has: page.getByRole('rowheader', { name, exact: true }),
  });
  const hold = async (ms = 1300) => { if (demo) await page.waitForTimeout(ms); };

  async function openNav(label: string) {
    await nav.getByRole('link', { name: label, exact: true }).click();
    await expect(page.getByRole('heading', { name: label, level: 1, exact: true })).toBeVisible();
  }

  async function openRowAction(entity: string, action: string, dialogName: string) {
    const iconButton = row(entity).getByRole('button', { name: action, exact: true });
    await expect(iconButton.locator('svg')).toBeVisible();
    await iconButton.click();
    const dialog = modal(dialogName);
    await expect(dialog).toBeVisible();
    return dialog;
  }

  async function save(name: string) {
    const dialog = modal(name);
    await dialog.getByRole('button', { name: 'Lưu', exact: true }).click();
    await expect(dialog).toBeHidden();
  }

  async function confirmDelete(name: string) {
    await modal(name).getByRole('button', { name: 'Xóa', exact: true }).click();
  }

  // Bước 1: Đăng nhập, tạo và sửa danh mục qua modal.
  // Mong đợi: Dòng mới xuất hiện trong bảng; modal chi tiết hiển thị mô tả đã sửa.
  await test.step('1. Tạo và cập nhật danh mục từ bảng và modal', async () => {
    await page.goto('/login');
    await page.getByLabel('Email', { exact: true }).fill('local@playground.local');
    await page.getByLabel('Mật khẩu', { exact: true }).fill('Playground-local-2026!');
    await button('Đăng nhập').click();
    await expect(page).toHaveURL(/\/dashboard$/);
    await openNav('Danh mục');
    await button('Thêm danh mục').click();
    const create = modal('Thêm danh mục');
    await create.getByLabel('Tên', { exact: true }).fill(category);
    await create.getByLabel('Mô tả', { exact: true }).fill('Dụng cụ pha cà phê tại nhà.');
    await hold();
    await save('Thêm danh mục');
    await expect(row(category)).toBeVisible();
    const edit = await openRowAction(category, 'Sửa', 'Sửa danh mục');
    await edit.getByLabel('Mô tả', { exact: true }).fill('Dụng cụ pha cà phê tại nhà, dễ vệ sinh.');
    await save('Sửa danh mục');
    await openRowAction(category, 'Chi tiết', 'Chi tiết danh mục');
    await expect(categoryDetail.getByRole('heading', { name: category, exact: true })).toBeVisible();
    await expect(categoryDetail.getByText('Dụng cụ pha cà phê tại nhà, dễ vệ sinh.')).toBeVisible();
    await expect(page).toHaveURL(/\/categories$/);
    await hold();
    await categoryDetail.getByRole('button', { name: 'Đóng', exact: true }).filter({ hasText: 'Đóng' }).click();
    await expect(categoryDetail).toBeHidden();
  });

  // Bước 2: Tạo sản phẩm thuộc danh mục vừa thêm rồi sửa giá.
  // Mong đợi: Bảng và chi tiết hiển thị đúng SKU, danh mục và giá mới.
  await test.step('2. Tạo sản phẩm và xác nhận giá đã sửa', async () => {
    await openNav('Sản phẩm');
    await button('Thêm sản phẩm').click();
    const create = modal('Thêm sản phẩm');
    await create.getByLabel('Tên', { exact: true }).fill(product);
    await create.getByLabel('SKU', { exact: true }).fill(sku);
    await create.getByRole('combobox', { name: 'Danh mục' }).click();
    await page.getByRole('option', { name: category, exact: true }).click();
    await create.getByLabel('Mô tả', { exact: true }).fill('Bình nhỏ gọn cho hai tách, dùng tại nhà.');
    await create.getByLabel('Giá', { exact: true }).fill('249000.50');
    await hold();
    await save('Thêm sản phẩm');
    await expect(row(product)).toContainText(sku);
    const edit = await openRowAction(product, 'Sửa', 'Sửa sản phẩm');
    await edit.getByLabel('Giá', { exact: true }).fill('239000.50');
    await save('Sửa sản phẩm');
    await expect(row(product)).toContainText('239000.50');
    await openRowAction(product, 'Chi tiết', 'Chi tiết sản phẩm');
    await expect(productDetail.getByRole('heading', { name: product, exact: true })).toBeVisible();
    await expect(productDetail.getByText(category, { exact: true })).toBeVisible();
    await expect(page).toHaveURL(/\/products$/);
  });

  // Bước 3: Tải hai ảnh trong modal, chọn ảnh khác làm đại diện và đóng modal.
  // Mong đợi: Có hai ảnh xem trước và ảnh đại diện mới hiển thị đúng trong bảng.
  await test.step('3. Tải hai ảnh và đổi ảnh đại diện từ modal chi tiết', async () => {
    await productDetail.getByLabel('Ảnh sản phẩm', { exact: true }).setInputFiles([
      resolve(__dirname, 'fixtures/teal.png'), resolve(__dirname, 'fixtures/amber.png'),
    ]);
    await expect(productDetail.getByRole('img', { name: 'Xem trước: teal.png' })).toBeVisible();
    await expect(productDetail.getByRole('img', { name: 'Xem trước: amber.png' })).toBeVisible();
    const upload = productDetail.getByRole('button', { name: 'Tải ảnh lên', exact: true });
    if (demo) await upload.scrollIntoViewIfNeeded();
    await hold();
    await upload.click();
    const alternate = productDetail.getByRole('listitem').filter({
      has: page.getByRole('button', { name: 'Đặt làm ảnh đại diện', exact: true }),
    });
    const selected = alternate.locator('img');
    await expect(selected).toBeVisible();
    const selectedSrc = await selected.getAttribute('src');
    expect(selectedSrc).toMatch(/\/api\/catalog\/products\/.+\/images\/.+\/content$/);
    await alternate.getByRole('button', { name: 'Đặt làm ảnh đại diện', exact: true }).click();
    const selectedCard = productDetail.getByRole('listitem').filter({ has: page.locator(`img[src="${selectedSrc}"]`) });
    await expect(selectedCard.getByText('Ảnh đại diện', { exact: true })).toBeVisible();
    await hold();
    await productDetail.getByRole('button', { name: 'Đóng', exact: true }).filter({ hasText: 'Đóng' }).click();
    await expect(productDetail).toBeHidden();
    const thumbnail = row(product).getByRole('img', { name: `Ảnh đại diện: ${product}`, exact: true });
    await expect(thumbnail).toHaveAttribute('src', selectedSrc!);
    await expect.poll(() => thumbnail.evaluate((img: HTMLImageElement) => img.complete && img.naturalWidth > 0)).toBe(true);
    await hold();
  });

  // Bước 4: Thử xóa danh mục đang dùng từ nút icon.
  // Mong đợi: Modal báo lỗi, danh mục không bị xóa.
  await test.step('4. Không thể xóa danh mục còn sản phẩm', async () => {
    await openNav('Danh mục');
    await openRowAction(category, 'Xóa', 'Xóa danh mục');
    await confirmDelete('Xóa danh mục');
    await expect(modal('Xóa danh mục').getByRole('alert')).toContainText(/sản phẩm/i);
    await hold(1700);
    await modal('Xóa danh mục').getByRole('button', { name: 'Hủy', exact: true }).click();
    await expect(row(category)).toBeVisible();
  });

  // Bước 5: Xóa ảnh đại diện, rồi xóa sản phẩm và danh mục từ bảng.
  // Mong đợi: Ảnh còn lại là ảnh đại diện, các dòng đã xóa biến mất.
  await test.step('5. Xóa ảnh, sản phẩm và danh mục', async () => {
    await openNav('Sản phẩm');
    await openRowAction(product, 'Chi tiết', 'Chi tiết sản phẩm');
    const primary = productDetail.getByRole('listitem').filter({ has: page.getByText('Ảnh đại diện', { exact: true }) });
    await primary.getByRole('button', { name: 'Xóa ảnh', exact: true }).click();
    await confirmDelete('Xóa ảnh');
    await expect(modal('Xóa ảnh')).toBeHidden();
    await expect(productDetail.getByRole('button', { name: 'Xóa ảnh', exact: true })).toHaveCount(1);
    await expect(productDetail.getByText('Ảnh đại diện', { exact: true })).toBeVisible();
    await productDetail.getByRole('button', { name: 'Đóng', exact: true }).filter({ hasText: 'Đóng' }).click();
    await expect(productDetail).toBeHidden();
    await openRowAction(product, 'Xóa', 'Xóa sản phẩm');
    await hold();
    await confirmDelete('Xóa sản phẩm');
    await expect(row(product)).toHaveCount(0);
    await openNav('Danh mục');
    await openRowAction(category, 'Xóa', 'Xóa danh mục');
    await confirmDelete('Xóa danh mục');
    await expect(row(category)).toHaveCount(0);
    await hold();
  });
});
