# Module Views (`views/`)

Compose a screen for routes in `app/`. `OrderListView` mounts the filter provider and imports the [filter and list components](./module-components.md).

`views/order-list-view.tsx`

```tsx
import { OrderStatusFilter } from '../components/order-status-filter'
import { OrdersList } from '../components/orders-list'
import { OrderFiltersProvider } from '../stores/order-filters'

export function OrderListView({ cacheScope }: { cacheScope: string }) {
  return (
    <OrderFiltersProvider>
      <h1>Orders</h1>
      <OrderStatusFilter />
      <OrdersList cacheScope={cacheScope} />
    </OrderFiltersProvider>
  )
}
```

[Back to business modules](./modules.md)
