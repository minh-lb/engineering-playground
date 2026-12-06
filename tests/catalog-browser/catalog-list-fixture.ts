import type { Page } from '@playwright/test';
import { expect } from '@playwright/test';

export async function catalogFixture(page: Page, baseURL: string) {
  const headers = { Origin: baseURL };
  const prefix = `E2E-${Date.now().toString(36).toUpperCase()}`;
  const categoryIds: string[] = [];
  const productIds: string[] = [];
  const loggedIn = await page.request.post('/api/auth/login', {
    headers,
    data: { email: 'local@playground.local', password: 'Playground-local-2026!' },
  });
  expect(loggedIn.status()).toBe(200);

  async function create(path: 'categories' | 'products', data: object, ids: string[]) {
    const response = await page.request.post(`/api/catalog/${path}`, { headers, data });
    expect(response.status()).toBe(201);
    const { id } = await response.json() as { id: string };
    ids.push(id);
    return id;
  }

  return {
    prefix,
    category: (name: string, description = '') => create('categories', { name, description }, categoryIds),
    product: (data: { name: string; sku: string; categoryId: string; status: 'ACTIVE' | 'INACTIVE' }) =>
      create('products', { price: '30.00', ...data }, productIds),
    async cleanup() {
      for (const [type, ids] of [['products', productIds], ['categories', categoryIds]] as const) {
        for (const id of ids) {
          const result = await page.request.delete(`/api/catalog/${type}/${id}`, { headers });
          expect([204, 404]).toContain(result.status());
        }
      }
    },
  };
}

export async function searchCatalog(page: Page, query: string) {
  await page.getByRole('searchbox', { name: 'Tìm kiếm', exact: true }).fill(query);
  await page.getByRole('button', { name: 'Tìm', exact: true }).click();
}
