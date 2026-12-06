import { execFileSync } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { resolve } from 'node:path';
import { expect, test } from '@playwright/test';

function backend(command: 'pause' | 'unpause') {
  execFileSync('docker', ['compose', command, 'backend-nestjs'], {
    cwd: resolve(__dirname, '../../applications'),
    timeout: 10_000,
    stdio: 'pipe',
  });
}

test('Trang riêng tư hiện loading rồi báo lỗi khi backend kiểm tra phiên không phản hồi', async ({ page, context, baseURL }) => {
  test.skip(process.env.AUTH_VERIFY_COMPOSE_OUTAGE !== '1', 'Cần Docker Compose riêng để tạm dừng backend.');
  const app = new URL(baseURL ?? 'http://localhost:3000');
  let paused = false;
  try {
    // Bước 1: Đặt cookie phiên giả, tạm dừng backend rồi mở Cài đặt.
    // Mong đợi: Trong khi chờ kiểm tra phiên, hiện loading và không lộ bất kỳ dữ liệu private nào.
    await test.step('1. Backend chưa phản hồi: thấy màn hình chờ, không thấy nội dung private', async () => {
      await context.addCookies([{ name: 'ep_session', value: randomBytes(32).toString('base64url'), url: app.origin, httpOnly: true }]);
      backend('pause');
      paused = true;
      await page.goto('/settings', { waitUntil: 'commit' });
      await expect(page.getByRole('status')).toHaveText('Đang tải trang…');
      await expect(page.getByRole('button', { name: 'Tài khoản' })).toHaveCount(0);
      await expect(page.getByRole('heading', { name: 'Cài đặt tài khoản' })).toHaveCount(0);
    });

    // Bước 2: Tiếp tục chờ đến khi việc kiểm tra phiên hết thời gian.
    // Mong đợi: Hiện lỗi có thể thử lại, không giả định đã đăng xuất và không lộ thông tin tài khoản.
    await test.step('2. Hết thời gian kiểm tra: báo không khả dụng, không mở trang private', async () => {
      await expect(page.getByRole('main').getByRole('alert')).toHaveText('Không thể kiểm tra phiên đăng nhập. Vui lòng tải lại trang để thử lại.');
      await expect(page.getByRole('status')).toHaveCount(0);
      await expect(page).toHaveURL(/\/settings$/);
      await expect(page.getByRole('button', { name: 'Tài khoản' })).toHaveCount(0);
    });

    // Bước 3: Khôi phục backend và tải lại.
    // Mong đợi: Backend xác nhận phiên giả là không hợp lệ, trình duyệt chuyển về trang đăng nhập.
    await test.step('3. Khôi phục dịch vụ: phiên không hợp lệ chuyển về đăng nhập', async () => {
      backend('unpause');
      paused = false;
      await page.reload();
      await expect(page).toHaveURL(/\/login(?:\?|$)/);
    });
  } finally {
    if (paused) backend('unpause');
  }
});
