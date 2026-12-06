import { expect } from '@playwright/test';
import { test } from './catalog-test';
import { catalogFixture, searchCatalog } from './catalog-list-fixture';

const demo = process.env.CATALOG_DEMO === '1';

if (demo) {
  test.use({
    viewport: { width: 1120, height: 800 },
    video: { mode: 'on', size: { width: 1120, height: 800 } },
    launchOptions: { executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE, slowMo: 240 },
  });
}

test('Bảng sản phẩm phân trang, tìm theo tên hoặc SKU và kết hợp bộ lọc', async ({ page, baseURL, catalogSession }) => {
  test.setTimeout(90_000);
  const fixture = await catalogFixture(page, baseURL!, catalogSession);
  const { prefix } = fixture;
  const hold = async () => { if (demo) await page.waitForTimeout(1400); };
  const nameA = `${prefix} Danh mục A`;
  const nameB = `${prefix} Danh mục B`;
  try {
    // Bước 1: Chuẩn bị sáu sản phẩm thuộc hai danh mục, sau đó tìm theo cụm tên.
    // Mong đợi: Chọn 5 dòng mỗi trang cho thấy 5 kết quả trước và 1 kết quả còn lại.
    await test.step('1. Tìm theo tên và chuyển sang trang thứ hai', async () => {
      const a = await fixture.category(nameA);
      const b = await fixture.category(nameB);
      for (let i = 1; i <= 6; i++) {
        await fixture.product({
          name: `${prefix} Máy ${i}`, sku: `${prefix}-SKU-${i}`, categoryId: i <= 4 ? a : b,
          status: i % 2 ? 'ACTIVE' : 'INACTIVE',
        });
      }
      await page.goto('/products');
      await searchCatalog(page, `${prefix.toLowerCase()} máy`);
      await page.getByLabel('Số dòng mỗi trang', { exact: true }).selectOption('5');
      await expect(page.getByText('Trang 1 / 2 · 6 kết quả', { exact: true })).toBeVisible();
      await expect(page.getByRole('rowheader').filter({ hasText: prefix })).toHaveCount(5);
      await hold();
      await page.getByRole('button', { name: 'Trang sau', exact: true }).click();
      await expect(page.getByText('Trang 2 / 2 · 6 kết quả', { exact: true })).toBeVisible();
      await expect(page.getByRole('rowheader').filter({ hasText: prefix })).toHaveCount(1);
      await hold();
    });

    // Bước 2: Lọc trạng thái và danh mục khi đang ở trang 2.
    // Mong đợi: Quay lại trang 1 và chỉ còn sản phẩm thỏa cả hai bộ lọc.
    await test.step('2. Kết hợp trạng thái và danh mục; đặt lại số trang', async () => {
      await page.getByRole('combobox', { name: 'Trạng thái', exact: true }).click();
      await page.getByRole('option', { name: 'Hoạt động', exact: true }).click();
      await expect(page.getByText('Trang 1 / 1 · 3 kết quả', { exact: true })).toBeVisible();
      const select = page.getByRole('combobox', { name: 'Danh mục', exact: true });
      await select.fill(nameB);
      await page.getByRole('option', { name: nameB, exact: true }).click();
      await expect(page.getByText('Trang 1 / 1 · 1 kết quả', { exact: true })).toBeVisible();
      await hold();
      await expect(page.getByRole('rowheader', { name: `${prefix} Máy 5`, exact: true })).toBeVisible();
      await hold();
    });

    // Bước 3: Xóa bộ lọc, tìm một SKU và thử từ khóa không có kết quả.
    // Mong đợi: SKU tìm đúng một dòng, truy vấn không khớp hiển thị trạng thái rỗng.
    await test.step('3. Tìm theo SKU và kiểm tra trạng thái không có kết quả', async () => {
      await page.getByRole('button', { name: 'Xóa bộ lọc', exact: true }).click();
      await searchCatalog(page, `${prefix.toLowerCase()}-sku-2`);
      await expect(page.getByRole('rowheader', { name: `${prefix} Máy 2`, exact: true })).toBeVisible();
      await expect(page.getByText('Trang 1 / 1 · 1 kết quả', { exact: true })).toBeVisible();
      await hold();
      await searchCatalog(page, `${prefix}-nonexistent`);
      await expect(page.getByRole('rowheader').filter({ hasText: prefix })).toHaveCount(0);
      await expect(page.getByText('Không có kết quả phù hợp.', { exact: true })).toBeVisible();
      await hold();
    });
  } finally {
    await fixture.cleanup();
  }
});
