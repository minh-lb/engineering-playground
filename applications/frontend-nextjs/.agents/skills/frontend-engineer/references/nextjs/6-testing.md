# Testing Next.js Features

Reuse the project's runners, fixtures, setup files, and test locations. The examples apply to the [orders module](./project-structure/modules.md) and use Vitest, React Testing Library, and Playwright. Keep each requirement at the lowest layer that can demonstrate it. Use browser coverage for behavior that depends on a real Next.js route or async Server Component. [Next.js testing](https://nextjs.org/docs/app/guides/testing) · [Vitest in Next.js](https://nextjs.org/docs/app/guides/testing/vitest)

| Layer | What to verify |
| --- | --- |
| Unit | Pure rules and parsers. Cover valid input, empty values, and invalid shapes or status values. |
| Component | User-visible rendering and interaction. Include loading, empty, error, retry, and disabled states as applicable. |
| Integration | Contracts across services, hooks, routes, or providers. Cover request mapping, response validation, and errors. Use a real `QueryClient` to test cache isolation and invalidation. |
| E2E | Critical user journeys through the running app. Cover successful writes, denied access, recovery, and persistence where required. |

## Cover every reachable case

Before writing tests, map the affected requirements and supported states to test cases. Reuse existing evidence rather than duplicate checks at every layer. Include normal flows, empty and invalid input, boundaries, loading and errors, permissions, recovery and retries, and relevant concurrent actions or out-of-order responses. Identify the expected outcome and test layer for every reachable case. Keep existing tests in the map when they already prove a case.

Cover distinct in-scope outcomes, not a Cartesian product of independent inputs. Scale depth by change and risk: focused regression checks for localized edits, equivalence classes and boundaries for input domains, decision tables for interacting rules, and representative combinations for independent low-risk factors. Exhaust interacting combinations when required by the contract or security risk. In the orders example, test every supported status and include stale responses, duplicate writes, expired sessions, module-wide read denial across filters, write denial with readable rows, tenant switches, and connection loss. The filter-specific alternative requires its own denial/recovery tests. Use the [order update scenarios](./5-order-mutation.md#test-through-orders) for write-specific cases.

Treat a missing case as a coverage gap. Mark combinations as inapplicable only when a contract or invariant makes them unreachable. Report any planned tests that could not run. A line-coverage percentage alone does not establish behavior coverage.

For substantial or high-risk changes use one row per distinct reachable outcome in a coverage map; for small changes a short list or existing checks can provide equivalent traceability. Record the requirement, initial state, input or trigger, expected outcome, test layer, and test location or gap. The examples below show how to write each kind of test.

## Unit

Call the real parser with data at the API boundary. Assert the returned data or failure.

`src/modules/orders/services/parse-order-response.test.ts`

```ts
import { expect, it } from 'vitest'

import { parseOrders } from './parse-order-response'

it('accepts an empty order list', () => {
  expect(parseOrders([])).toEqual([])
})

it.each(['pending', 'paid', 'cancelled'] as const)('accepts the %s status', (status) => {
  expect(parseOrders([{ id: 'ORD-001', status }])).toEqual([{ id: 'ORD-001', status }])
})

it.each([
  { name: 'a null payload', payload: null },
  { name: 'an object instead of a list', payload: { orders: [] } },
  { name: 'a null item', payload: [null] },
  { name: 'a missing ID', payload: [{ status: 'paid' }] },
  { name: 'a missing status', payload: [{ id: 'ORD-001' }] },
  { name: 'a non-string ID', payload: [{ id: 123, status: 'paid' }] },
  { name: 'a blank ID', payload: [{ id: ' ', status: 'paid' }] },
  { name: 'an unknown status', payload: [{ id: 'ORD-001', status: 'unknown' }] },
])('rejects $name', ({ payload }) => {
  expect(() => parseOrders(payload)).toThrow(/Invalid order/)
})
```

## Component

Render the component with the provider it uses in the app. Interact through an accessible element and assert visible behavior. Use the project's DOM test environment and cleanup. [Testing Library queries](https://testing-library.com/docs/queries/about/) · [User Event](https://testing-library.com/docs/user-event/intro/)

`src/modules/orders/components/order-status-filter.test.tsx`

```tsx
// @vitest-environment jsdom
import { cleanup, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, expect, it } from 'vitest'

import { OrderFiltersProvider } from '../stores/order-filters'
import { OrderStatusFilter } from './order-status-filter'

afterEach(cleanup)

it('changes the selected status to Paid', async () => {
  const user = userEvent.setup()
  render(
    <OrderFiltersProvider>
      <OrderStatusFilter />
    </OrderFiltersProvider>,
  )

  const filter = screen.getByRole('combobox', { name: 'Order status' })
  await user.selectOptions(filter, screen.getByRole('option', { name: 'Paid' }))

  expect(filter).toHaveProperty('value', 'paid')
})
```

## Integration

Test the service and parser together with a stub at the Axios boundary. To verify actual HTTP serialization, status handling, or interception, use the project's HTTP fixture, such as MSW or a test server. For React Query integration, create a fresh client per test and disable retries when checking the immediate error path. [MSW for Node.js](https://mswjs.io/guides/integrations/node) · [Testing React Query](https://tanstack.com/query/latest/docs/framework/react/guides/testing)

`src/modules/orders/services/orders.test.ts`

```ts
import { afterEach, expect, it, vi } from 'vitest'

import { apiClient } from '../../../lib/api-client'
import { getOrders } from './orders'

afterEach(() => {
  vi.restoreAllMocks()
  vi.unstubAllEnvs()
})

it('forwards the status and cancellation signal and returns validated orders', async () => {
  vi.stubEnv('NEXT_PUBLIC_USE_MOCK_API', 'false')
  const signal = new AbortController().signal
  const get = vi.spyOn(apiClient, 'get').mockResolvedValue({
    data: [{ id: 'ORD-001', status: 'paid', extra: 'ignored' }],
  })

  await expect(getOrders({ status: 'paid', signal })).resolves.toEqual([
    { id: 'ORD-001', status: 'paid' },
  ])
  expect(get).toHaveBeenCalledWith('/orders', { params: { status: 'paid' }, signal })
})
```

## End-to-end

Use the running app, the project's Playwright `baseURL`, and an authorized test session from the existing fixture or `storageState` setup. Keep credentials and stored auth state out of source control. Give each test or parallel worker isolated data. Use role or label locators and retrying assertions. Synchronize with the expected UI or request and use traces to diagnose failures. [Playwright best practices](https://playwright.dev/docs/best-practices) · [Authentication fixtures](https://playwright.dev/docs/authentication)

This test intercepts HTTP with the [app's mock mode](./project-structure/shared-source.md#mock-api) disabled. Test the same journey against an isolated test backend to verify authorization and persistence across reloads. [Playwright API mocking](https://playwright.dev/docs/mock)

`tests/e2e/orders.spec.ts`

```ts
import { expect, test } from '@playwright/test'

test('moves a paid order out of the pending list', async ({ page }) => {
  let status: 'pending' | 'paid' = 'pending'

  await page.route((url) => /^\/api\/orders(?:\/ORD-001)?$/.test(url.pathname), async (route) => {
    const request = route.request()
    const url = new URL(request.url())

    if (request.method() === 'GET' && url.pathname === '/api/orders') {
      const orders = url.searchParams.get('status') === status ? [{ id: 'ORD-001', status }] : []
      return route.fulfill({ json: orders })
    }

    if (request.method() === 'PATCH' && url.pathname === '/api/orders/ORD-001') {
      if (request.postDataJSON()?.status !== 'paid') return route.fulfill({ status: 400 })

      status = 'paid'
      return route.fulfill({ json: { id: 'ORD-001', status } })
    }

    return route.fulfill({ status: 405 })
  })

  await page.goto('/orders')
  const order = page.getByRole('listitem').filter({ hasText: 'ORD-001' })
  await expect(order).toBeVisible()
  await order.getByRole('button', { name: 'Mark as paid' }).click()
  await expect(page.getByText('No orders found.')).toBeVisible()

  await page.getByRole('combobox', { name: 'Order status' }).selectOption('paid')
  await expect(order).toContainText('Paid')
})
```

For visible changes exercise relevant browser viewports, keyboard/focus, labels and failure/recovery; compare approved designs when available. For private data distinguish filter-specific and module-wide denial, read/write permission and late callbacks. Run the focused file with the project's test scripts, then the affected suites. When using the tools directly, run `npx vitest run <test-file>` or `npx playwright test <spec-file>`. Report passing, failed, flaky, skipped, and unrun checks separately. State whether E2E used HTTP interception or a test backend.

[Back to the implementation guide](./4-codebase-implementation.md#verify-before-handoff)
