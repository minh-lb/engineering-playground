import { randomUUID } from 'node:crypto';
import { test as base, expect } from '@playwright/test';
import type { APIResponse, Browser, BrowserContext, Locator, Page } from '@playwright/test';

type User = { id: string; displayName: string };
type AuthAccount = {
  user: User;
  storageState: Awaited<ReturnType<BrowserContext['storageState']>>;
};
type Accounts = { owner: AuthAccount; sso: AuthAccount; guest: AuthAccount };
type Peer = { context: BrowserContext; page: Page; user: User };
export type Conversation = { id: string; lastReadSequence: string; unreadCount: number };
export type Message = { id: string; clientMessageId: string; content: string; sequence: string };

export const localOrigin = 'http://localhost:3000';
export const ticketsAreAws = process.env.CHAT_EXPECT_MODE === 'appsync';
const passwordAccounts = [
  { email: 'local@playground.local', password: 'Playground-local-2026!' },
  { email: 'chat-demo@playground.local', password: 'Playground-chat-2026!' },
] as const;
const keycloakAccount = { email: 'sso@playground.local', password: 'Playground-sso-2026!' };

export async function json<T>(response: APIResponse, status = 200): Promise<T> {
  expect(response.status(), `${new URL(response.url()).pathname}`).toBe(status);
  return response.json() as Promise<T>;
}

export function origin(baseURL: string = localOrigin) {
  return { Origin: new URL(baseURL).origin };
}

async function signIn(browser: Browser, baseURL: string, account: typeof passwordAccounts[number] | typeof keycloakAccount, sso = false): Promise<AuthAccount> {
  const context = await browser.newContext({ baseURL, locale: 'vi-VN' });
  try {
    if (sso) {
      const page = await context.newPage();
      await page.goto('/login');
      await page.getByRole('link', { name: 'Đăng nhập bằng Keycloak' }).click();
      await expect(page).toHaveURL(/\/realms\/engineering-playground\//);
      await page.locator('#username').fill(account.email);
      await page.locator('#password').fill(account.password);
      await page.locator('#kc-login').click();
      await expect(page).toHaveURL(/\/dashboard$/);
    } else {
      const response = await context.request.post('/api/auth/login', {
        headers: origin(baseURL),
        data: account,
      });
      expect(response.status(), `Đăng nhập tài khoản thử nghiệm ${account.email}`).toBe(200);
    }
    const { user } = await json<{user: User}>(await context.request.get('/api/auth/session'));
    return { user, storageState: await context.storageState() };
  } finally {
    await context.close();
  }
}

export const test = base.extend<{ peers: Record<keyof Accounts, Peer> }, { chatAccounts: Accounts }>({
  chatAccounts: [async ({ browser }, use, worker) => {
    const baseURL = worker.project.use.baseURL ?? localOrigin;
    const owner = await signIn(browser, baseURL, passwordAccounts[0]);
    const sso = await signIn(browser, baseURL, keycloakAccount, true);
    const guest = await signIn(browser, baseURL, passwordAccounts[1]);
    // A single real login per person per worker avoids the shared IP rate limit.
    await use({ owner, sso, guest });
    for (const { storageState } of [owner, sso, guest]) {
      const context = await browser.newContext({ baseURL, storageState });
      try { await context.request.post('/api/auth/logout', { headers: origin(baseURL) }); }
      finally { await context.close(); }
    }
  }, { scope: 'worker' }],
  peers: async ({ browser, baseURL, chatAccounts }, use) => {
    const peers = {} as Record<keyof Accounts, Peer>;
    try {
      for (const key of Object.keys(chatAccounts) as (keyof Accounts)[]) {
        const { user, storageState } = chatAccounts[key];
        const context = await browser.newContext({ baseURL, storageState, locale: 'vi-VN' });
        peers[key] = { context, user, page: await context.newPage() };
      }
      await use(peers);
    } finally {
      await Promise.all(Object.values(peers).map(({ context }) => context.close()));
    }
  },
});

export const path = (id: string) => `/api/chat/conversations/${id}`;

export function openConversation(page: Page, id: string): Locator {
  return page.getByTestId(`chat-conversation-${id}`);
}

export async function choosePerson(page: Page, user: User) {
  const search = page.getByTestId('chat-find-users');
  await search.fill(user.displayName);
  await page.getByTestId(`chat-user-${user.id}`).click();
}

export async function sendText(page: Page, content: string) {
  await page.getByTestId('chat-composer').fill(content);
  await page.getByTestId('chat-send').click();
}

export async function postText(peer: Peer, id: string, content: string, clientMessageId: string = randomUUID()) {
  return json<Message>(await peer.context.request.post(`${path(id)}/messages`, {
    headers: origin(peer.page.url().startsWith('http') ? peer.page.url() : undefined),
    data: { clientMessageId, content },
  }));
}

export const marker = (label: string) => `${label} ${randomUUID()}`;

export function observeAppSync(page: Page) {
  const data: string[] = [];
  let subscriptions = 0;
  page.on('websocket', socket => {
    if (new URL(socket.url()).pathname !== '/event/realtime') return;
    socket.on('framereceived', ({ payload }) => {
      if (typeof payload !== 'string') return;
      try {
        const frame = JSON.parse(payload) as { type?: string };
        if (frame.type === 'subscribe_success') subscriptions++;
        if (frame.type === 'data') data.push(payload);
      } catch { /* Ignore non-JSON frames. */ }
    });
  });
  return {
    get subscriptions() { return subscriptions; },
    async expectSubscribed(minimum = 1) {
      if (ticketsAreAws) await expect.poll(() => subscriptions).toBeGreaterThanOrEqual(minimum);
    },
    async expectDelivery(type: string, conversationId: string, content: string) {
      if (!ticketsAreAws) return;
      const matches = () => data.filter(frame => frame.includes(type) && frame.includes(conversationId));
      await expect.poll(() => matches().length).toBeGreaterThan(0);
      expect(matches().some(frame => frame.includes(content))).toBe(false);
    },
  };
}

export function messageText(page: Page, text: string): Locator {
  return page.getByTestId(/^chat-message-/).getByText(text, { exact: true });
}
