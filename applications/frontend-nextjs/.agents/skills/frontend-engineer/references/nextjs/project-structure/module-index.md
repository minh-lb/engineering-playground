# Module Entry Point (`index.ts`)

Export only intentional public API from `index.ts` where this matches project conventions. Separate client-safe and server-only entry points; avoid internal imports through the module's own barrel.

`src/modules/orders/index.ts`

```ts
export { OrderListView } from './views/order-list-view'
```

Use the project's server-side `requireSession()` and adapt its import and fields as needed. `cacheEpoch` is a non-secret access-generation identifier supplied by the trusted session/access owner. It changes on login, tenant activation (including A → B → A), or permission-context change. It is stable within one access context. The API authorizes each request. The example assumes central generation/cleanup and recovery are supplied by the app.

`src/app/(private)/orders/page.tsx`

```tsx
import { requireSession } from '../../../lib/auth/require-session'
import { OrderListView } from '../../../modules/orders'

export default async function OrdersPage() {
  const session = await requireSession()
  const cacheScope = JSON.stringify([session.cacheEpoch, session.userId, session.tenantId ?? null])

  return <OrderListView key={cacheScope} cacheScope={cacheScope} />
}
```

[Back to business modules](./modules.md)
