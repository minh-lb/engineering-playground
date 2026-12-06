import { expect } from '@playwright/test';
import { test } from './catalog-test';
import { catalogFixture, searchCatalog } from './catalog-list-fixture';

test('Bảng danh mục phân trang, tìm theo mô tả và lọc theo sản phẩm tham chiếu', async ({ page, baseURL, catalogSession }) => {
  test.setTimeout(90_000);
  const fixture = await catalogFixture(page, baseURL!, catalogSession);
  const { prefix } = fixture;
  const referenced = `${prefix} Danh mục 2`;
  try {
    // Bước 1: Chuẩn bị sáu danh mục có số liệu tìm chung, một danh mục có sản phẩm.
    // Mong đợi: Hai trang trả đúng 5 + 1 bản ghi khi tìm theo mô tả.
    await test.step('1. Tìm danh mục theo mô tả và chuyển trang', async () => {
      await fixture.category(`${prefix} Danh mục 1`, `Mô tả ${prefix} riêng`);
      const categoryId = await fixture.category(referenced, `Mô tả ${prefix} riêng`);
      for (let i = 3; i <= 6; i++) {
        await fixture.category(`${prefix} Danh mục ${i}`, `Mô tả ${prefix} riêng`);
      }
      await fixture.product({ name: 'Sản phẩm tham chiếu', sku: `${prefix}-USED`, categoryId, status: 'ACTIVE' });
      await page.goto('/categories');
      await searchCatalog(page, `mô tả ${prefix.toLowerCase()}`);
      await page.getByLabel('Số dòng mỗi trang', { exact: true }).selectOption('5');
      await expect(page.getByText('Trang 1 / 2 · 6 kết quả', { exact: true })).toBeVisible();
      await expect(page.getByRole('rowheader').filter({ hasText: prefix })).toHaveCount(5);
      await page.getByRole('button', { name: 'Trang sau', exact: true }).click();
      await expect(page.getByText('Trang 2 / 2 · 6 kết quả', { exact: true })).toBeVisible();
      await expect(page.getByRole('rowheader').filter({ hasText: prefix })).toHaveCount(1);
    });

    // Bước 2: Bật lần lượt hai bộ lọc tình trạng sử dụng.
    // Mong đợi: Danh mục có sản phẩm xuất hiện ở nhóm Có và không có ở nhóm Chưa có.
    await test.step('2. Lọc theo tình trạng sử dụng và kiểm tra số dòng', async () => {
      const usage = page.getByRole('combobox', { name: 'Sử dụng', exact: true });
      await usage.click();
      await page.getByRole('option', { name: 'Có sản phẩm', exact: true }).click();
      await expect(page.getByText('Trang 1 / 1 · 1 kết quả', { exact: true })).toBeVisible();
      await expect(page.getByRole('rowheader', { name: referenced, exact: true })).toBeVisible();
      await usage.click();
      await page.getByRole('option', { name: 'Chưa có sản phẩm', exact: true }).click();
      await expect(page.getByText('Trang 1 / 1 · 5 kết quả', { exact: true })).toBeVisible();
      await expect(page.getByRole('rowheader', { name: referenced, exact: true })).toHaveCount(0);
    });

    // Bước 3: Bỏ lọc sử dụng, chuyển trang 2 và xóa dòng duy nhất tại đó.
    // Mong đợi: Khi trang 2 biến mất, bảng quay về trang 1 với 5 kết quả.
    await test.step('3. Xóa dòng cuối trang và quay về trang còn dữ liệu', async () => {
      await page.getByRole('button', { name: 'Xóa bộ lọc', exact: true }).click();
      await searchCatalog(page, `mô tả ${prefix}`);
      await expect(page.getByText('Trang 1 / 2 · 6 kết quả', { exact: true })).toBeVisible();
      await page.getByRole('button', { name: 'Trang sau', exact: true }).click();
      await expect(page.getByText('Trang 2 / 2 · 6 kết quả', { exact: true })).toBeVisible();
      const oldest = page.getByRole('row').filter({ has: page.getByRole('rowheader', { name: `${prefix} Danh mục 1`, exact: true }) });
      await oldest.getByRole('button', { name: 'Xóa', exact: true }).click();
      await page.getByRole('dialog', { name: 'Xóa danh mục' }).getByRole('button', { name: 'Xóa', exact: true }).click();
      await expect(page.getByText('Trang 1 / 1 · 5 kết quả', { exact: true })).toBeVisible();
      await expect(oldest).toHaveCount(0);
    });
  } finally {
    await fixture.cleanup();
  }
});
