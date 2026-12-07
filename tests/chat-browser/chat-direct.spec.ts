import { expect } from '@playwright/test';
import {
  choosePerson, json, marker, messageText, observeAppSync, openConversation, origin, path,
  sendText, test, ticketsAreAws, type Conversation, type Message,
} from './chat-test';

test('Hai người nhắn riêng, thấy tin mới không tải lại và dùng chung một cuộc trò chuyện', async ({ peers, baseURL }) => {
  const { owner, sso } = peers;
  const messages = marker('Chào từ trình duyệt dùng mật khẩu');
  const receipt = marker('Chào từ trình duyệt dùng Keycloak');
  let conversationId: string;
  const senderSocket = observeAppSync(owner.page);
  const receiverSocket = observeAppSync(sso.page);

  // Bước 1. Mở Chat ở hai phiên riêng và kiểm tra transport.
  // Mong đợi: Chế độ khớp môi trường; trong sandbox AWS cả hai đã subscribe thật.
  await test.step('1. Hai người đăng nhập độc lập và mở trang Chat', async () => {
    const ticket = await json<{ mode: string }>(await sso.context.request.post('/api/chat/realtime/token', { headers: origin(baseURL) }));
    expect(ticket.mode).toBe(ticketsAreAws ? 'appsync' : 'local');
    await owner.page.goto('/chat');
    await sso.page.goto('/chat');
    await senderSocket.expectSubscribed();
    await receiverSocket.expectSubscribed();
  });

  // Bước 2. Tìm người dùng SSO và bắt đầu nhắn riêng, sau đó bắt đầu ngược lại.
  // Mong đợi: Hai người thấy cùng ID, chỉ một cuộc trò chuyện cho cùng cặp.
  await test.step('2. Tạo chat 1-1 và xác nhận không tạo trùng', async () => {
    await owner.page.getByTestId('chat-create-direct').click();
    await choosePerson(owner.page, sso.user);
    await owner.page.getByTestId('chat-create-submit').click();
    await expect(owner.page.getByTestId('chat-active-title')).toHaveText(sso.user.displayName);
    const ownersList = await json<{ items: { id: string; peer: { id: string } | null }[] }>(await owner.context.request.get('/api/chat/conversations'));
    const matching = ownersList.items.filter(row => row.peer?.id === sso.user.id);
    expect(matching).toHaveLength(1);
    conversationId = matching[0].id;
    const duplicate = await json<Conversation>(await sso.context.request.post('/api/chat/conversations', {
      headers: origin(baseURL), data: { type: 'DIRECT', userId: owner.user.id },
    }));
    expect(duplicate.id).toBe(conversationId);
    const prior = await json<Conversation & { lastMessage: Message | null }>(await sso.context.request.get(path(conversationId)));
    if (prior.lastMessage) {
      await json(await sso.context.request.post(`${path(conversationId)}/read`, {
        headers: origin(baseURL), data: { messageId: prior.lastMessage.id },
      }));
    }
    const ssoList = await json<{ items: { peer: { id: string } | null }[] }>(await sso.context.request.get('/api/chat/conversations'));
    expect(ssoList.items.filter(row => row.peer?.id === owner.user.id)).toHaveLength(1);
  });

  // Bước 3. Gửi từ A trong khi B ở danh sách.
  // Mong đợi: B thấy badge chưa đọc mà không tải lại và nội dung khi mở đúng hội thoại.
  await test.step('3. Người nhận thấy badge và mở được tin vừa gửi', async () => {
    await sendText(owner.page, messages);
    await receiverSocket.expectDelivery('message.created', conversationId, messages);
    await expect(messageText(owner.page, messages)).toBeVisible();
    await expect(sso.page.getByTestId(`chat-unread-${conversationId}`)).toHaveText('1');
    await openConversation(sso.page, conversationId).click();
    await expect(messageText(sso.page, messages)).toBeVisible();
    await expect(sso.page.getByTestId(`chat-unread-${conversationId}`)).toHaveCount(0);
    await expect.poll(async () => {
      const conversation = await json<Conversation>(await sso.context.request.get(path(conversationId)));
      return Number(conversation.lastReadSequence);
    }).toBeGreaterThan(0);
  });

  // Bước 4. B trả lời và A tải lại trang.
  // Mong đợi: A nhận ngay và xem lại đúng nội dung đã lưu, không có bản sao.
  await test.step('4. Nhận tin trả lời và giữ lịch sử qua reload', async () => {
    await sendText(sso.page, receipt);
    await senderSocket.expectDelivery('message.created', conversationId, receipt);
    await expect(messageText(owner.page, receipt)).toBeVisible();
    await owner.page.reload();
    await openConversation(owner.page, conversationId).click();
    await expect(messageText(owner.page, messages)).toHaveCount(1);
    await expect(messageText(owner.page, receipt)).toHaveCount(1);
  });
});
