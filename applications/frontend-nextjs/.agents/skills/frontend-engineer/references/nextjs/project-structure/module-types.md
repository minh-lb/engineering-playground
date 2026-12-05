# Module Types (`types/`)

Define business and service input types here. Share `ORDER_STATUSES` across the filter, `OrderStatus`, and the response validator.

`types/order.ts`

```ts
export const ORDER_STATUSES = ['pending', 'paid', 'cancelled'] as const
export type OrderStatus = (typeof ORDER_STATUSES)[number]

export type Order = {
  id: string
  status: OrderStatus
}

export type GetOrdersPayload = {
  status: OrderStatus
  signal?: AbortSignal
}

export type UpdateOrderStatusPayload = {
  id: string
  status: OrderStatus
}
```

[Back to business modules](./modules.md)
