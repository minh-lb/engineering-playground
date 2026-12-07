import { randomUUID } from 'node:crypto';
import { expect } from '@playwright/test';
import type { WebSocketRoute } from '@playwright/test';
import { json, marker, messageText, observeAppSync, openConversation, origin, path, postText, test, ticketsAreAws, type Conversation, type Message } from './chat-test';

test('Trình duyệt mất kết nối đồng bộ tin đã lưu; gửi lại cùng mã không tạo hai tin', async ({ peers, baseURL }) => {
  const { owner, sso } = peers;
  const content = marker('Tin nhắn gửi khi mất kết nối');
  const followUp = marker('Tin nhắn sau khi kết nối lại');
  const clientMessageId = randomUUID();
  let id: string;
  const socket = observeAppSync(sso.page);
  let browserSocket: WebSocketRoute | undefined;
  let appSyncSocket: WebSocketRoute | undefined;
  let offline = false;
  let subscriptionsBeforeOutage = 0;
  if (ticketsAreAws) {
    await sso.page.routeWebSocket(url => url.pathname === '/event/realtime', route => {
      if (offline) return route.close({ code: 1011 });
      browserSocket = route;
      appSyncSocket = route.connectToServer();
    });
  }

  // Bước 1. Hai người vào cùng hội thoại. Mong đợi: Người nhận đang xem hội thoại.
  await test.step('1. Chuẩn bị hai phiên và mở hội thoại', async () => {
    const chat = await json<Conversation>(await owner.context.request.post('/api/chat/conversations', {
      headers: origin(baseURL), data: { type: 'DIRECT', userId: sso.user.id },
    }));
    id = chat.id;
    await owner.page.goto('/chat');
    await sso.page.goto('/chat');
    await socket.expectSubscribed();
    await openConversation(sso.page, id).click();
    await expect(sso.page.getByTestId('chat-composer')).toBeVisible();
  });

  // Bước 2. Cho B offline, gửi lại cùng một mã. Mong đợi: DB chỉ giữ một bản ghi, B chưa thấy.
  await test.step('2. Gửi và thử lại trong lúc người nhận offline', async () => {
    offline = true;
    subscriptionsBeforeOutage = socket.subscriptions;
    await sso.context.setOffline(true);
    // Closing the existing socket is explicit: changing the HTTP offline state
    // alone need not interrupt an already-open WebSocket.
    await browserSocket?.close({ code: 1011 });
    await appSyncSocket?.close({ code: 1011 });
    try {
      const sent = await postText(owner, id, content, clientMessageId);
      const retried = await postText(owner, id, content, clientMessageId);
      expect(retried.id).toBe(sent.id);
      const history = await json<{ items: Message[] }>(await owner.context.request.get(`${path(id)}/messages`));
      expect(history.items.filter(item => item.clientMessageId === clientMessageId)).toHaveLength(1);
      await expect(messageText(sso.page, content)).toHaveCount(0);
    } finally {
      offline = false;
      await sso.context.setOffline(false);
    }
  });

  // Bước 3. B online lại. Mong đợi: Tin cũ được bù, tin mới tiếp tục đến, không thấy trùng.
  await test.step('3. Kết nối lại và đồng bộ tin bị bỏ lỡ không reload', async () => {
    await socket.expectSubscribed(subscriptionsBeforeOutage + 1);
    await expect(messageText(sso.page, content)).toBeVisible();
    await postText(owner, id, followUp);
    await socket.expectDelivery('message.created', id, followUp);
    await expect(messageText(sso.page, followUp)).toBeVisible();
    await expect(messageText(sso.page, content)).toHaveCount(1);
  });
});
