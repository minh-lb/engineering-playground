import { randomUUID } from 'node:crypto';
import { expect } from '@playwright/test';
import {
  json, marker, messageText, observeAppSync, openConversation, origin, path, postText, test,
  type Conversation, type Message,
} from './chat-test';

test('Người được thêm vào hoặc tham gia lại không thấy các tin nằm ngoài thời gian là thành viên', async ({ peers, baseURL }) => {
  const { owner, sso, guest } = peers;
  const headers = origin(baseURL);
  const oldText = marker('Trước khi tham gia');
  const visibleText = marker('Trong lần tham gia thứ nhất');
  const removedText = marker('Gửi cùng lúc xóa thành viên');
  const newText = marker('Trong lần tham gia thứ hai');
  let id: string;
  const guestSocket = observeAppSync(guest.page);

  // Bước 1. A tạo nhóm với B rồi gửi tin. C được thêm sau đó.
  // Mong đợi: C vào được nhóm nhưng không thấy tin cũ; API lịch sử không trả nội dung cũ.
  await test.step('1. Thành viên mới không đọc được nội dung gửi trước lúc tham gia', async () => {
    const chat = await json<Conversation>(await owner.context.request.post('/api/chat/conversations', {
      headers, data: { type: 'GROUP', name: marker('Nhóm kiểm tra quyền'), memberIds: [sso.user.id] },
    }));
    id = chat.id;
    await postText(owner, id, oldText);
    await guest.page.goto('/chat');
    await guestSocket.expectSubscribed();
    const add = await owner.context.request.post(`${path(id)}/members`, { headers, data: { userIds: [guest.user.id] } });
    expect(add.status()).toBe(200);
    await openConversation(guest.page, id).click();
    await expect(guest.page.getByTestId('chat-composer')).toBeVisible();
    expect(await json<{items: Message[]}>(await guest.context.request.get(`${path(id)}/messages`))).toMatchObject({ items: [] });
    await expect(messageText(guest.page, oldText)).toHaveCount(0);
    await postText(owner, id, visibleText);
    await guestSocket.expectDelivery('message.created', id, visibleText);
    await expect(messageText(guest.page, visibleText)).toBeVisible();
  });

  // Bước 2. A gửi tin đồng thời với xóa C.
  // Mong đợi: C biến mất khỏi danh sách và không còn quyền đọc hoặc gửi.
  await test.step('2. Xóa thành viên đồng thời khi có tin mới', async () => {
    const [message, remove] = await Promise.all([
      postText(owner, id, removedText),
      owner.context.request.delete(`${path(id)}/members/${guest.user.id}`, { headers }),
    ]);
    expect(remove.status()).toBe(204);
    expect(message.content).toBe(removedText);
    await expect(openConversation(guest.page, id)).toHaveCount(0);
    await expect(messageText(guest.page, visibleText)).toHaveCount(0);
    await expect(messageText(guest.page, removedText)).toHaveCount(0);
    expect((await guest.context.request.get(`${path(id)}/messages`)).status()).toBe(404);
    const rejected = await guest.context.request.post(`${path(id)}/messages`, {
      headers, data: { content: 'Gửi sau khi rời', clientMessageId: randomUUID() },
    });
    expect(rejected.status()).toBe(404);
  });

  // Bước 3. A thêm lại C và gửi tin khác. C tự rời nhóm.
  // Mong đợi: Chỉ hiện tin từ lần tham gia mới; A và B vẫn thấy toàn bộ lịch sử.
  await test.step('3. Tham gia lại bắt đầu lịch sử mới rồi có thể tự rời', async () => {
    expect((await owner.context.request.post(`${path(id)}/members`, {
      headers, data: { userIds: [guest.user.id] },
    })).status()).toBe(200);
    await openConversation(guest.page, id).click();
    await postText(owner, id, newText);
    await expect(messageText(guest.page, newText)).toBeVisible();
    await expect(messageText(guest.page, visibleText)).toHaveCount(0);
    await expect(messageText(guest.page, removedText)).toHaveCount(0);
    const earlierMember = await json<{items: Message[]}>(await sso.context.request.get(`${path(id)}/messages`));
    expect(earlierMember.items.map(item => item.content)).toEqual([newText, removedText, visibleText, oldText]);

    await guest.page.getByTestId('chat-members').click();
    await guest.page.getByTestId('chat-leave').click();
    await guest.page.getByRole('button', { name: 'Rời nhóm', exact: true }).last().click();
    await expect(openConversation(guest.page, id)).toHaveCount(0);
    const active = await json<{items: {id: string}[]}>(await owner.context.request.get(`${path(id)}/members`));
    expect(active.items.map(item => item.id).sort()).toEqual([owner.user.id, sso.user.id].sort());
  });
});
