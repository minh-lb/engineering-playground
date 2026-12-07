import { expect } from '@playwright/test';
import { json, marker, origin, path, postText, test, type Conversation, type Message } from './chat-test';

test('Cursor lấy đủ tin đúng thứ tự; đánh dấu tin cũ không lùi mốc đã đọc', async ({ peers, baseURL }) => {
  const { owner, sso } = peers;
  const headers = origin(baseURL);
  let id: string;
  const sent: Message[] = [];

  // Bước 1. Gửi năm tin trong nhóm mới. Mong đợi: Có đúng năm ID và thứ tự tăng dần.
  await test.step('1. Chuẩn bị nhóm mới với năm tin', async () => {
    const chat = await json<Conversation>(await owner.context.request.post('/api/chat/conversations', {
      headers, data: { type: 'GROUP', name: marker('Nhóm phân trang'), memberIds: [sso.user.id] },
    }));
    id = chat.id;
    for (let index = 0; index < 5; index++) sent.push(await postText(owner, id, marker(`Tin ${index + 1}`)));
    expect(new Set(sent.map(message => message.id)).size).toBe(5);
    const detail = await json<Conversation>(await sso.context.request.get(path(id)));
    expect(detail.unreadCount).toBe(5);
  });

  // Bước 2. Lấy lần lượt 3 trang bằng cursor. Mong đợi: 2 + 2 + 1; không trùng hoặc bỏ sót.
  await test.step('2. Dùng cursor đọc từ tin mới nhất đến tin cũ nhất', async () => {
    let cursor: string | null | undefined;
    const received: string[] = [];
    for (const count of [2, 2, 1]) {
      const params = { limit: 2, ...(cursor ? { before: cursor } : {}) };
      const page = await json<{ items: Message[]; nextCursor: string | null }>(
        await sso.context.request.get(`${path(id)}/messages`, { params }),
      );
      expect(page.items).toHaveLength(count);
      received.push(...page.items.map(message => message.id));
      cursor = page.nextCursor;
      if (count === 2) expect(cursor).toMatch(/^\d+$/);
    }
    expect(cursor).toBeNull();
    expect(received).toEqual(sent.map(message => message.id).reverse());
  });

  // Bước 3. Đánh dấu tin mới nhất rồi gửi mốc cũ hơn. Mong đợi: Mốc giữ nguyên, unread vẫn là 0.
  await test.step('3. Mốc đã đọc chỉ tiến lên, không bao giờ lùi', async () => {
    for (const message of [sent[4], sent[1]]) {
      const result = await json<{lastReadSequence: string}>(await sso.context.request.post(`${path(id)}/read`, {
        headers, data: { messageId: message.id },
      }));
      expect(result.lastReadSequence).toBe(sent[4].sequence);
    }
    const detail = await json<Conversation>(await sso.context.request.get(path(id)));
    expect(detail.unreadCount).toBe(0);
  });
});
