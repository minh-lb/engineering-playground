import { execFileSync } from 'node:child_process';
import { resolve } from 'node:path';
import { expect } from '@playwright/test';
import { test } from '../catalog-browser/catalog-test';

const outageMessage = 'Không thể kiểm tra phiên đăng nhập. Vui lòng tải lại trang để thử lại.';

function backend(command: 'pause' | 'unpause') {
  execFileSync('docker', ['compose', command, 'backend-nestjs'], {
    cwd: resolve(__dirname, '../../applications'), timeout: 10_000,
  });
}

test('Audit Log không chuyển về đăng nhập khi backend tạm thời không kiểm tra được phiên', async ({ page, context, catalogSession }) => {
  test.skip(process.env.AUTH_VERIFY_COMPOSE_OUTAGE !== '1', 'Cần stack test riêng để tạm dừng backend.');
  test.setTimeout(75_000);
  await context.addCookies(catalogSession.cookies);

  // Bước 1. Vào tổng quan với phiên quản trị viên thật.
  // Mong đợi: Có mục điều hướng Nhật ký hoạt động.
  await test.step('1. Mở tổng quan với phiên quản trị viên', async () => {
    await page.goto('/dashboard');
    await expect(page.getByRole('link', { name: 'Nhật ký hoạt động' })).toBeVisible();
  });

  // Bước 2. Tạm dừng backend rồi mở Nhật ký qua menu.
  // Mong đợi: Không hiển thị nhật ký hoặc chuyển hướng đăng nhập khi chưa biết phiên có còn hợp lệ.
  let paused = false;
  try {
    await test.step('2. Backend tạm ngừng: báo lỗi kiểm tra phiên, giữ đúng URL và không lộ log', async () => {
      backend('pause');
      paused = true;
      await page.getByRole('link', { name: 'Nhật ký hoạt động' }).click();
      await expect(page.getByText(outageMessage, { exact: true })).toBeVisible();
      await expect(page).toHaveURL(/\/audit-logs$/);
      await expect(page.getByRole('columnheader', { name: 'Nội dung' })).toHaveCount(0);

      const direct = await context.newPage();
      try {
        await direct.goto(new URL('/audit-logs', page.url()).href);
        await expect(direct.getByText(outageMessage, { exact: true })).toBeVisible();
        await expect(direct).toHaveURL(/\/audit-logs$/);
        await expect(direct.getByRole('columnheader', { name: 'Nội dung' })).toHaveCount(0);
      } finally {
        await direct.close();
      }
    });
  } finally {
    if (paused) backend('unpause');
  }

  // Bước 3. Khôi phục backend rồi tải lại.
  // Mong đợi: Phiên thật vẫn hợp lệ và hiển thị bảng Audit Log.
  await test.step('3. Backend trở lại: tải được nhật ký mà không cần đăng nhập lại', async () => {
    await page.reload();
    await expect(page.getByRole('columnheader', { name: 'Nội dung' })).toBeVisible();
  });
});
