# Shared Source Code in `src/`

Keep business-specific code in its [module](./modules.md). Use these directories for app-wide code.

| Directory | Contents |
| --- | --- |
| `hooks/` | Reusable React hooks, such as input debouncing. |
| `lib/` | HTTP clients and SDK adapters. |
| `config/` | App configuration, such as the default locale. |
| `providers/` | React providers, such as the theme provider. |
| `stores/` | Shared UI state, such as display preferences. |
| `types/` | Shared data contracts, such as pagination. |
| `utils/` | General helpers, such as date formatting. |

## HTTP client

Use the project SDK when it covers the endpoint. Otherwise reuse its Axios client or configure one in `lib/`. Do not add Axios solely to match this example; use the installed HTTP mechanism or native fetch where suitable. [Axios instances](https://axios.rest/pages/advanced/create-an-instance)

`src/lib/api-client.ts`

```ts
import axios from 'axios'

export const apiClient = axios.create({
  baseURL: '/api',
})
```

This browser client resolves `/orders` to the same-origin `/api/orders`. Server calls need a server-configured SDK or client with the appropriate URL and per-request credentials. [Axios request configuration](https://axios.rest/pages/advanced/request-config) · [Orders service](./module-service.md)

## React Query

Reuse the app's React Query version, `QueryClient`, and provider. Adapt the examples to the installed API. The examples use v5. If absent, prefer existing framework/data facilities; add a compatible dependency only when justified and authorized by project policy or the user. Use the project's package manager.

`src/providers/query-provider.tsx`

```tsx
'use client'

import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { useState, type ReactNode } from 'react'

export function QueryProvider({ children }: { children: ReactNode }) {
  const [queryClient] = useState(() => new QueryClient())

  return (
    <QueryClientProvider client={queryClient}>
      {children}
    </QueryClientProvider>
  )
}
```

If the app needs a provider, mount it in the existing `src/app/layout.tsx` while preserving metadata, styles, and wrappers. [Client-side hook](./module-hooks.md)

```tsx
import type { ReactNode } from 'react'

import { QueryProvider } from '../providers/query-provider'
import './globals.css'

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <body>
        <QueryProvider>{children}</QueryProvider>
      </body>
    </html>
  )
}
```

Scope private data by verified identity, tenant and non-secret access generation. Keep secrets out of keys. The central access owner must gate rendering during transitions, cancel reads, remove affected private queries and persisted copies and reset private UI state before enabling a new generation. Never reuse a generation on A → B → A. Scope write callbacks and ignore obsolete results. The example's cache-only access gate does not replace trusted auth or server authorization; do not persist its marker or mutation variables. [Route scope](./module-index.md) · [QueryClient](https://tanstack.com/query/latest/docs/framework/react/reference/classes/QueryClient)

## Mock API

Keep the mode check in `src/utils/` and sample data in the module's `services/mocks/`. [Orders service](./module-service.md)

`src/utils/is-mock-api-enabled.ts`

```ts
export function isMockApiEnabled(): boolean {
  return (
    process.env.NODE_ENV !== 'production' &&
    process.env.NEXT_PUBLIC_USE_MOCK_API === 'true'
  )
}
```

Set `NEXT_PUBLIC_USE_MOCK_API=true` in the root `.env.development.local` or the test environment, then restart the process. Next.js bundles public flags at build time. The helper always returns `false` in production. [Next.js environment variables](https://nextjs.org/docs/app/guides/environment-variables#bundling-environment-variables-for-the-browser)

For `next dev` E2E, set the flag in the Next.js process. For production-build E2E, use a test API or intercept HTTP. [Choosing a test environment](../4-codebase-implementation.md#verify-before-handoff)

[Back to the project structure](../1-project-structure.md)
