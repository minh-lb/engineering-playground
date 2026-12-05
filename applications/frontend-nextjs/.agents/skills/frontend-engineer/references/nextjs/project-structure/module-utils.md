# Module Utilities (`utils/`)

Keep module-specific helpers here. `formatOrderStatus('pending')` returns `Pending` for the filter and list.

`utils/format-order-status.ts`

```ts
import type { OrderStatus } from '../types/order'

const labels: Record<OrderStatus, string> = {
  pending: 'Pending',
  paid: 'Paid',
  cancelled: 'Cancelled',
}

export function formatOrderStatus(status: OrderStatus): string {
  return labels[status]
}
```

[Back to business modules](./modules.md)
