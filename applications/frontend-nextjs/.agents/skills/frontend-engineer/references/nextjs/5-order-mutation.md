# Updating an Order Status

**Mark as paid** sends PATCH /api/orders/:id with status paid and expects the updated Order. The API owns authorization, transition validation and concurrency control. In this illustrative contract PATCH 403 denies module writes; GET 403 denies module reads. Adapt to the actual denial scope.

## Service

`services/update-order-status.ts`

```ts
import { apiClient } from '../../../lib/api-client'
import { isMockApiEnabled } from '../../../utils/is-mock-api-enabled'
import type { Order, UpdateOrderStatusPayload } from '../types/order'
import { parseOrder } from './parse-order-response'

export async function updateOrderStatus(payload: UpdateOrderStatusPayload): Promise<Order> {
  if (isMockApiEnabled()) {
    const { updateMockOrderStatus } = await import('./mocks/orders')
    return updateMockOrderStatus(payload)
  }
  const { data } = await apiClient.patch<unknown>(`/orders/${encodeURIComponent(payload.id)}`, {
    status: payload.status,
  })
  return parseOrder(data)
}
```

## Scoped mutation and cache refresh

`hooks/use-update-order-status.ts`

```ts
'use client'

import { useIsMutating, useMutation, useQueryClient } from '@tanstack/react-query'

import { getOrderAccessStatus } from '../services/orders'
import { updateOrderStatus } from '../services/update-order-status'
import type { UpdateOrderStatusPayload } from '../types/order'
import { orderKeys } from './order-query-keys'
import { getOrderAccess, getOrderSessionMarker, markOrderAccess } from './order-session-cache'

type Dispatch = {
  payload: UpdateOrderStatusPayload
  marker: NonNullable<ReturnType<typeof getOrderSessionMarker>>
}

class WriteBlocked extends Error {}

export function useUpdateOrderStatus(cacheScope: string) {
  const queryClient = useQueryClient()
  const mutationKey = orderKeys.update(cacheScope)
  const mutationFilters = { mutationKey, exact: true }
  const isWriting = useIsMutating(mutationFilters) > 0
  const filters = { queryKey: orderKeys.lists(cacheScope) }

  const mutation = useMutation({
    mutationKey,
    mutationFn: ({ payload, marker }: Dispatch) => {
      const access = getOrderAccess(queryClient, cacheScope)
      if (marker !== getOrderSessionMarker(queryClient, cacheScope) || !access ||
          access.sessionExpired || access.readDenied || access.writeDenied || access.writeUncertain) {
        throw new WriteBlocked('Access changed before dispatch')
      }
      return updateOrderStatus(payload)
    },
    networkMode: 'always',
    retry: false,
    onSuccess: async (_data, { marker }) => {
      if (marker !== getOrderSessionMarker(queryClient, cacheScope)) return
      await queryClient.cancelQueries(filters)
      const access = getOrderAccess(queryClient, cacheScope)
      if (marker === getOrderSessionMarker(queryClient, cacheScope) &&
          access && !access.sessionExpired && !access.readDenied) {
        void queryClient.invalidateQueries(filters)
      }
    },
    onError: (error, { marker, payload }) => {
      if (error instanceof WriteBlocked) return
      const code = getOrderAccessStatus(error)
      markOrderAccess(queryClient, cacheScope, marker,
        code === 401 ? 'sessionExpired' : code === 403 ? 'writeDenied' : 'writeUncertain', payload.id)
    },
  })

  function updateStatus(payload: UpdateOrderStatusPayload) {
    const marker = getOrderSessionMarker(queryClient, cacheScope)
    const access = getOrderAccess(queryClient, cacheScope)
    if (!marker || !access || access.sessionExpired || access.readDenied ||
        access.writeDenied || access.writeUncertain ||
        queryClient.isMutating(mutationFilters) > 0) return
    mutation.mutate({ payload, marker })
  }

  return { updateStatus, isWriting }
}
```

The marker is captured per dispatch, not in a mutable ref. Obsolete callbacks cannot cancel/refetch new-generation lists or lock new access state. Do not persist these illustrative mutation variables (the marker is a live object). A 401 locks reads and writes; a write 403 preserves authorized reads but locks module writes. Ambiguous errors retain the affected order ID in the scoped access gate and conservatively lock writes until the application's authoritative reconciliation flow checks the affected order and decides whether retry is safe. That flow is application-specific and not implemented here; ordinary list refresh or route remount does not unlock it. If recovery crosses sessions, reconcile the operation using the trusted backend rather than assuming a new generation resolves it. Do not reuse this illustrative flow as a complete auth or write-recovery system.

## User action

`components/mark-order-paid-button.tsx`

```tsx
export function MarkOrderPaidButton({
  disabled,
  onMarkPaid,
}: { disabled: boolean; onMarkPaid: () => void }) {
  return (
    <button type="button" disabled={disabled} onClick={onMarkPaid}>
      Mark as paid
    </button>
  )
}
```

The [list](./project-structure/module-components.md) uses scoped pending and access state; a synchronous mutation-cache guard rejects duplicate dispatch.

## Test through orders

| Scenario | Expected result |
| --- | --- |
| Mark paid with both filters cached. | Order leaves pending and appears in paid after requery. |
| GET captured pre-write data; PATCH succeeds. | Cancel stale GET and requery affected lists. |
| Rapid duplicate click or route remount during write. | One PATCH; no additional write until refresh/recovery. |
| GET 403 with multiple cached filters. | Hide all module rows, cancel/evict lists; trusted recheck needed. |
| PATCH 403 with authorized GET. | Retain authorized rows, hide write controls across navigation. |
| Timeout or ambiguous PATCH error. | Keep write lock; reconcile authoritative order state before retry. |
| Late 401, 403 or success across A → B → A. | New access generation/cache remains untouched. |
| Reload after successful update. | Verify persistence against test API/store; local samples reset. |

[Implementation](./4-codebase-implementation.md) · [Security](./11-security.md) · [Network mode](https://tanstack.com/query/latest/docs/framework/react/guides/network-mode) · [QueryClient](https://tanstack.com/query/latest/docs/framework/react/reference/classes/QueryClient)
