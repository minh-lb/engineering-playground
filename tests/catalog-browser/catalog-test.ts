import { expect, test as base } from '@playwright/test';
import type { APIRequestContext } from '@playwright/test';

export type CatalogSession = Awaited<ReturnType<APIRequestContext['storageState']>>;

export const test = base.extend<object, { catalogSession: CatalogSession }>({
  catalogSession: [async ({ playwright }, use, worker) => {
    // A single real login per worker keeps catalog checks isolated from the login
    // rate-limit budget. Each test still gets its own browser context and records.
    const baseURL = worker.project.use.baseURL ?? 'http://localhost:3000';
    const api = await playwright.request.newContext({ baseURL, extraHTTPHeaders: { Origin: baseURL } });
    try {
      const response = await api.post('/api/auth/login', {
        data: { email: 'local@playground.local', password: 'Playground-local-2026!' },
      });
      expect(response.status()).toBe(200);
      await use(await api.storageState());
      await api.post('/api/auth/logout');
    } finally {
      await api.dispose();
    }
  }, { scope: 'worker' }],
});
