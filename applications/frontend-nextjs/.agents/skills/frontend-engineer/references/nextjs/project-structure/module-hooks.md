# Module Hooks (`hooks/`)

This React Query v5 example assumes a GET 403 denies the module read scope (unknown scope also fails closed). PATCH 403 denies module writes, not authorized reads. Use the app's central access owner instead of this illustrative cache gate when available. Recovery requires trusted authorization and a fresh generation; the example does not implement login or permission rechecking.

`hooks/order-query-keys.ts`

```ts
import type { OrderStatus } from '../types/order'

const orderScope = (cacheScope: string) => ['orders', cacheScope] as const
const orderLists = (cacheScope: string) => [...orderScope(cacheScope), 'list'] as const

export const orderKeys = {
  scope: orderScope,
  access: (cacheScope: string) => [...orderScope(cacheScope), 'access'] as const,
  update: (cacheScope: string) => [...orderScope(cacheScope), 'update'] as const,
  lists: orderLists,
  list: (cacheScope: string, { status }: { status: OrderStatus }) =>
    [...orderLists(cacheScope), { status }] as const,
}
```

`hooks/order-session-cache.ts`

```ts
'use client'

import { skipToken, useQuery, type QueryClient } from '@tanstack/react-query'

import { orderKeys } from './order-query-keys'

type AccessState = {
  sessionExpired: boolean
  readDenied: boolean
  writeDenied: boolean
  writeUncertain: boolean
  uncertainOrderId: string | null
}
type AccessFlag = 'sessionExpired' | 'readDenied' | 'writeDenied' | 'writeUncertain'
const initialAccess: AccessState = {
  sessionExpired: false, readDenied: false, writeDenied: false, writeUncertain: false,
  uncertainOrderId: null,
}

export function useOrderAccess(cacheScope: string) {
  return useQuery<AccessState>({
    queryKey: orderKeys.access(cacheScope),
    queryFn: skipToken,
    initialData: initialAccess,
    placeholderData: () => undefined,
    gcTime: Infinity,
  }).data ?? initialAccess
}

export function getOrderSessionMarker(queryClient: QueryClient, cacheScope: string) {
  return queryClient.getQueryCache().find({
    queryKey: orderKeys.access(cacheScope), exact: true,
  })
}

export function getOrderAccess(queryClient: QueryClient, cacheScope: string) {
  return queryClient.getQueryData<AccessState>(orderKeys.access(cacheScope))
}

export function markOrderAccess(
  queryClient: QueryClient,
  cacheScope: string,
  marker: ReturnType<typeof getOrderSessionMarker>,
  flag: AccessFlag,
  uncertainOrderId?: string,
) {
  if (!marker || marker !== getOrderSessionMarker(queryClient, cacheScope)) return
  queryClient.setQueriesData<AccessState>({ queryKey: marker.queryKey, exact: true },
    current => current ? {
      ...current, [flag]: true,
      ...(flag === 'writeUncertain' && uncertainOrderId ? { uncertainOrderId } : {}),
    } : current)

  if (flag === 'sessionExpired' || flag === 'readDenied') {
    const filters = { queryKey: orderKeys.lists(cacheScope) }
    // Lock rendering before cancel/eviction; never clear the access gate here.
    void queryClient.cancelQueries(filters).then(() => {
      if (marker === getOrderSessionMarker(queryClient, cacheScope)) {
        queryClient.removeQueries(filters)
      }
    })
  }
}
```

`hooks/use-orders.ts`

```ts
'use client'

import { useQuery, useQueryClient } from '@tanstack/react-query'

import { getOrderAccessStatus, getOrders } from '../services/orders'
import type { Order, OrderStatus } from '../types/order'
import { orderKeys } from './order-query-keys'
import { getOrderSessionMarker, markOrderAccess, useOrderAccess } from './order-session-cache'

export function useOrders(cacheScope: string, status: OrderStatus) {
  const queryClient = useQueryClient()
  const access = useOrderAccess(cacheScope)
  const query = useQuery<Order[]>({
    queryKey: orderKeys.list(cacheScope, { status }),
    enabled: !access.sessionExpired && !access.readDenied,
    placeholderData: () => undefined,
    queryFn: async ({ signal }) => {
      const marker = getOrderSessionMarker(queryClient, cacheScope)
      const current = getOrderAccess(queryClient, cacheScope)
      if (!marker || !current || current.sessionExpired || current.readDenied) {
        throw new Error('Order reads are locked')
      }
      try {
        return await getOrders({ status, signal })
      } catch (error) {
        const code = getOrderAccessStatus(error)
        if (code === 401) markOrderAccess(queryClient, cacheScope, marker, 'sessionExpired')
        if (code === 403) markOrderAccess(queryClient, cacheScope, marker, 'readDenied')
        throw error
      }
    },
    networkMode: 'offlineFirst',
    retry: (count, error) => {
      const current = getOrderAccess(queryClient, cacheScope)
      return !!current && !current.sessionExpired && !current.readDenied &&
        getOrderAccessStatus(error) === undefined && count < 3
    },
  })
  return { query, access }
}
```

- Keys include identity/access generation and filter. Forward cancellation and do not display placeholder data from another filter.
- The shared access gate hides all affected cached reads immediately on module-wide denial or session expiry; cancellation/eviction follows. Gate state survives route remount until the central access owner retires the generation. Do not persist this illustrative gate or private cache.
- For explicitly filter-specific GET 403, replace only that query's data with a denied result and retain that denial across transient failures until an authorized read succeeds; do not use the module-wide handler unchanged.
- A fresh authorization check and generation are required for recovery. A successful unrelated GET does not clear a locked module. Late callbacks compare the captured marker and cannot affect a replacement generation.
- See [security](../11-security.md), [route scope](./module-index.md), and [React Query provider](./shared-source.md#react-query).

[Back to business modules](./modules.md)
