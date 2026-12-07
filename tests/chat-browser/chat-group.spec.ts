import { expect } from '@playwright/test';
import {
  choosePerson, json, marker, messageText, observeAppSync, openConversation, origin, path,
  sendText, test, type Conversation,
} from './chat-test';

test('Ba người chat nhóm; thành viên và chủ nhóm thấy đúng quyền, tên người gửi và trạng thái đọc', async ({ peers, baseURL }) => {
  const { owner, sso, guest } = peers;
  const group = marker('Nhóm thử nghiệm');
  const text = marker('Tin nhắn nhóm');
  let id: string;
  const ssoSocket = observeAppSync(sso.page);
  const guestSocket = observeAppSync(guest.page);

  // Bước 1. A tạo nhóm và chọn B, C. Mong đợi: Cả ba thấy nhóm, A có nút quản lý.
  await test.step('1. Tạo nhóm từ giao diện với hai người khác', async () => {
    await Promise.all([owner.page.goto('/chat'), sso.page.goto('/chat'), guest.page.goto('/chat')]);
    await ssoSocket.expectSubscribed();
    await guestSocket.expectSubscribed();
    await owner.page.getByTestId('chat-create-group').click();
    await owner.page.getByTestId('chat-group-name').fill(group);
    await choosePerson(owner.page, sso.user);
    await choosePerson(owner.page, guest.user);
    await owner.page.getByTestId('chat-create-submit').click();
    await expect(owner.page.getByTestId('chat-active-title')).toHaveText(group);
    const created = await json<{items: {id: string; name: string | null}[]}>(await owner.context.request.get('/api/chat/conversations'));
    id = created.items.find(item => item.name === group)!.id;
    await expect(openConversation(sso.page, id)).toBeVisible();
    await expect(openConversation(guest.page, id)).toBeVisible();
    await owner.page.getByTestId('chat-members').click();
    await expect(owner.page.getByTestId('chat-rename')).toBeVisible();
    await owner.page.keyboard.press('Escape');
  });

  // Bước 2. Gửi một tin cho nhóm. Mong đợi: B, C cùng nhận, thấy tên A, bộ đếm đọc độc lập.
  await test.step('2. Hai thành viên thấy tin, tên người gửi và số chưa đọc riêng', async () => {
    await sendText(owner.page, text);
    await Promise.all([
      ssoSocket.expectDelivery('message.created', id, text),
      guestSocket.expectDelivery('message.created', id, text),
    ]);
    const badge = `chat-unread-${id}`;
    await expect(sso.page.getByTestId(badge)).toHaveText('1');
    await expect(guest.page.getByTestId(badge)).toHaveText('1');
    await openConversation(sso.page, id).click();
    await expect(messageText(sso.page, text)).toBeVisible();
    const bubble = sso.page.getByTestId(/^chat-message-/).filter({ hasText: text });
    await expect(bubble).toContainText(owner.user.displayName);
    await expect(sso.page.getByTestId(badge)).toHaveCount(0);
    await expect(guest.page.getByTestId(badge)).toHaveText('1');
  });

  // Bước 3. B không có nút đổi tên. Sau khi A chuyển quyền, B có nút đổi tên, A không còn quyền này.
  await test.step('3. Giao diện cập nhật đúng sau khi chuyển quyền chủ nhóm', async () => {
    await sso.page.getByTestId('chat-members').click();
    await expect(sso.page.getByTestId(`chat-member-${sso.user.id}`)).toBeVisible();
    await expect(sso.page.getByTestId('chat-rename')).toHaveCount(0);
    await owner.page.getByTestId('chat-members').click();
    await expect(owner.page.getByTestId('chat-rename')).toBeVisible();
    const denied = await sso.context.request.patch(path(id), { headers: origin(baseURL), data: { name: marker('Tên không hợp lệ do thiếu quyền') } });
    expect(denied.status()).toBe(403);
    await owner.page.getByTestId(`chat-transfer-${sso.user.id}`).click();
    await owner.page.getByRole('button', { name: 'Lưu', exact: true }).click();
    await expect(sso.page.getByTestId('chat-rename')).toBeVisible();
    await expect(owner.page.getByTestId('chat-rename')).toHaveCount(0);
    const data = await json<Conversation & { role: string }>(await sso.context.request.get(path(id)));
    expect(data.role).toBe('OWNER');
  });
});
