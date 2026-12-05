# Module Components (`components/`)

Keep business-specific UI here and reusable UI in [`src/components/`](./components.md). [Component structure](../3-component-structure.md)

## Status badge

`components/order-status-badge.tsx`

```tsx
import type { OrderStatus } from '../types/order'
import { formatOrderStatus } from '../utils/format-order-status'

export function OrderStatusBadge({ status }: { status: OrderStatus }) {
  return <span>{formatOrderStatus(status)}</span>
}
```

## Status filter

`components/order-status-filter.tsx`

```tsx
'use client'

import { useOrderFilters } from '../stores/order-filters'
import { ORDER_STATUSES } from '../types/order'
import { formatOrderStatus } from '../utils/format-order-status'

export function OrderStatusFilter() {
  const { status, setStatus } = useOrderFilters()

  return (
    <label>
      Order status
      <select
        value={status}
        onChange={(event) => {
          const value = event.currentTarget.value
          const selected = ORDER_STATUSES.find((option) => option === value)
          if (selected) setStatus(selected)
        }}
      >
        {ORDER_STATUSES.map((option) => (
          <option key={option} value={option}>
            {formatOrderStatus(option)}
          </option>
        ))}
      </select>
    </label>
  )
}
```

## Orders list

`components/orders-list.tsx`

```tsx
'use client'

import { useOrders } from '../hooks/use-orders'
import { useUpdateOrderStatus } from '../hooks/use-update-order-status'
import { useOrderFilters } from '../stores/order-filters'
import { MarkOrderPaidButton } from './mark-order-paid-button'
import { OrderStatusBadge } from './order-status-badge'

export function OrdersList({ cacheScope }: { cacheScope: string }) {
  const { status } = useOrderFilters()
  const { query, access } = useOrders(cacheScope, status)
  const { updateStatus, isWriting } = useUpdateOrderStatus(cacheScope)
  const { data, isPaused, isError, isFetching, refetch } = query
  const orders = data

  if (access.sessionExpired) {
    return <p role="alert">Your session has expired. Please sign in again.</p>
  }

  if (access.readDenied) {
    return <p role="alert">You do not have access to orders.</p>
  }

  const loadError = orders === undefined
    ? 'Unable to load orders.'
    : 'Unable to refresh orders. Showing the last results.'

  return (
    <>
      {isWriting && <p role="status">Updating the order…</p>}
      {access.writeDenied && <p role="alert">You do not have permission to update orders.</p>}
      {access.writeUncertain && <p role="alert">Update outcome unknown. Further updates are blocked pending confirmation.</p>}
      {orders === undefined && !isError && (
        <p role="status">{isPaused ? 'Waiting for a connection…' : 'Loading orders…'}</p>
      )}
      {isError && (
        <div>
          <p role="alert">{loadError}</p>
          <button type="button" disabled={isFetching || isPaused} onClick={() => void refetch()}>
            Retry
          </button>
        </div>
      )}
      {orders !== undefined && isPaused && (
        <p role="status">Waiting for a connection to refresh orders…</p>
      )}
      {orders?.length === 0 && <p>No orders found.</p>}
      {orders && orders.length > 0 && (
        <ul>
          {orders.map((order) => (
            <li key={order.id}>
              {order.id} <OrderStatusBadge status={order.status} />
              {!isError && !access.writeDenied && !access.writeUncertain && order.status === 'pending' && (
                <MarkOrderPaidButton
                  disabled={isWriting || isFetching || isPaused}
                  onMarkPaid={() => updateStatus({ id: order.id, status: 'paid' })}
                />
              )}
            </li>
          ))}
        </ul>
      )}
    </>
  )
}
```

Retain authorized rows on transient read failures and offer a retry. The module-wide read gate hides all rows on GET 403 or current-session 401. PATCH 403 preserves authorized reads but hides writes. Ambiguous writes remain locked until the central recovery flow reconciles the result; the sample does not implement that flow. Pending writes and refreshes disable write controls. [Order update example](../5-order-mutation.md)

[Back to business modules](./modules.md)
