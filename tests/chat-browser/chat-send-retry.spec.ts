import { expect } from '@playwright/test';
import { json, marker, messageText, openConversation, origin, path, sendText, test, type Conversation, type Message } from './chat-test';

test('Lỗi mạng sau khi lưu tin vẫn cho thử lại với đúng mã tin nhắn ban đầu', async ({ peers, baseURL }) => {
  const { owner, sso } = peers;
  const text = marker('Tin nhắn cần thử lại');
  let id: string;
  let first: { clientMessageId: string; content: string } | undefined;

  // Bước 1. Mở nhóm thử nghiệm. Mong đợi: Ô nhập tin sẵn sàng.
  await test.step('1. Chuẩn bị nhóm mới để theo dõi đúng một tin', async () => {
    const chat = await json<Conversation>(await owner.context.request.post('/api/chat/conversations', {
      headers: origin(baseURL), data: { type: 'GROUP', name: marker('Nhóm thử gửi lại'), memberIds: [sso.user.id] },
    }));
    id = chat.id;
    await owner.page.goto('/chat');
    await openConversation(owner.page, id).click();
    await expect(owner.page.getByTestId('chat-composer')).toBeVisible();
  });

  // Bước 2. Lần gửi đầu được server lưu, nhưng trình duyệt không nhận phản hồi.
  // Mong đợi: Ứng dụng cho thử lại (hoặc tự đồng bộ nếu đã thấy tin); DB đã có bản ghi.
  await test.step('2. Giả lập mất phản hồi sau khi server đã lưu', async () => {
    // Giữ lịch sử phía người gửi tạm ở ảnh chụp rỗng để thử đúng UI retry,
    // trước khi trình duyệt có cơ hội tự bù tin đã lưu từ GET định kỳ.
    await owner.page.route(`**${path(id)}/messages*`, async route => {
      if (route.request().method() === 'GET') return route.fulfill({ json: { items: [], nextCursor: null } });
      if (first) {
        expect(route.request().postDataJSON()).toEqual(first);
        return route.continue();
      }
      first = route.request().postDataJSON();
      const saved = await route.fetch();
      expect(saved.status()).toBe(200);
      await route.abort('failed');
    });
    await sendText(owner.page, text);
    await expect(owner.page.getByTestId('chat-send-retry')).toBeVisible();
    const history = await json<{ items: Message[] }>(await sso.context.request.get(`${path(id)}/messages`));
    expect(history.items).toHaveLength(1);
    expect(history.items[0]).toMatchObject({ clientMessageId: first?.clientMessageId, content: text });
  });

  // Bước 3. Thử lại rồi bỏ giả lập mạng. Mong đợi: Mã client giữ nguyên và chỉ có một tin.
  await test.step('3. Gửi lại đúng mã và hiển thị một bản duy nhất', async () => {
    const sent = owner.page.waitForResponse(response => response.request().method() === 'POST' && response.url().endsWith(`${path(id)}/messages`));
    await owner.page.getByTestId('chat-send-retry').click();
    expect((await sent).status()).toBe(200);
    await owner.page.unroute(`**${path(id)}/messages*`);
    await expect(messageText(owner.page, text)).toBeVisible();
    await expect(messageText(owner.page, text)).toHaveCount(1);
    const history = await json<{ items: Message[] }>(await sso.context.request.get(`${path(id)}/messages`));
    expect(history.items).toHaveLength(1);
  });
});
