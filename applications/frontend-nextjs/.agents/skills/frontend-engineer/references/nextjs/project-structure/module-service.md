# Module Services (`services/`)

Prefer a typed payload object when multiple or evolving fields form a contract; preserve existing signatures for simple calls. Return validated module data. The example uses [`GetOrdersPayload` and `Order`](./module-types.md) and expects `GET /api/orders` to return an array from the same origin.

## Mock data

`services/mocks/orders.ts` uses the same status filter as the API. Reads and writes share in-memory sample data, which resets on a full reload.

```ts
import type { GetOrdersPayload, Order, UpdateOrderStatusPayload } from '../../types/order'

const mockOrders: Order[] = [
  { id: 'ORD-001', status: 'pending' },
  { id: 'ORD-002', status: 'paid' },
]

export function getMockOrders(payload: GetOrdersPayload): Order[] {
  return mockOrders
    .filter((order) => order.status === payload.status)
    .map((order) => ({ ...order }))
}

export function updateMockOrderStatus(payload: UpdateOrderStatusPayload): Order {
  const order = mockOrders.find(({ id }) => id === payload.id)
  if (!order) throw new Error('Order not found')

  if (order.status !== 'pending' || payload.status !== 'paid') {
    throw new Error('Invalid order transition')
  }
  order.status = payload.status
  return { ...order }
}
```

## Call the API or use mocks

Select mock mode with [`isMockApiEnabled()`](./shared-source.md#mock-api). For real requests, use the project's SDK or [shared Axios client](./shared-source.md#http-client). When using an SDK, follow its response contract and forward `AbortSignal` if supported. Validate responses with the project's schema or a boundary check.

`services/parse-order-response.ts`

```ts
import { ORDER_STATUSES, type Order } from '../types/order'

export function parseOrder(data: unknown): Order {
  if (typeof data !== 'object' || data === null || !('id' in data) || !('status' in data)) {
    throw new Error('Invalid order response')
  }

  const { id, status } = data
  const orderStatus = ORDER_STATUSES.find((value) => value === status)
  if (typeof id !== 'string' || id.trim() === '' || orderStatus === undefined) {
    throw new Error('Invalid order response')
  }

  return { id, status: orderStatus }
}

export function parseOrders(data: unknown): Order[] {
  if (!Array.isArray(data)) {
    throw new Error('Invalid order list response')
  }

  return data.map(parseOrder)
}
```

`services/orders.ts`

```ts
import { isAxiosError } from 'axios'

import { apiClient } from '../../../lib/api-client'
import { isMockApiEnabled } from '../../../utils/is-mock-api-enabled'
import type { GetOrdersPayload, Order } from '../types/order'
import { parseOrders } from './parse-order-response'

export function getOrderAccessStatus(error: unknown): 401 | 403 | undefined {
  if (!isAxiosError(error)) return undefined
  const status = error.response?.status
  return status === 401 || status === 403 ? status : undefined
}

export async function getOrders(payload: GetOrdersPayload): Promise<Order[]> {
  if (isMockApiEnabled()) {
    const { getMockOrders } = await import('./mocks/orders')
    return getMockOrders(payload)
  }

  const { data } = await apiClient.get<unknown>('/orders', {
    params: { status: payload.status },
    ...(payload.signal ? { signal: payload.signal } : {}),
  })
  return parseOrders(data)
}
```

The [query hook](./module-hooks.md) uses the same API in both modes. Axios serializes `params`, forwards cancellation, and propagates HTTP and network failures. See the [order update example](../5-order-mutation.md) for writes. [Request cancellation](https://axios.rest/pages/advanced/cancellation) · [Axios error handling](https://axios.rest/pages/advanced/error-handling)

[Back to business modules](./modules.md)
