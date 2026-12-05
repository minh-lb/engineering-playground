# Shared Module State (`stores/`)

Use the project's state solution for UI state shared by multiple components. The [query hook](./module-hooks.md) owns API results and loading state in this example; reuse the project's data solution and do not duplicate fetched data in UI stores.

- **React Context with `useState` or `useReducer`** fits state shared within one component tree. The example gives each provider its own order filter. [React Context](https://react.dev/learn/scaling-up-with-reducer-and-context)
- **Zustand** can provide selectors for individual state values. If initial state depends on the request or the store belongs to one route, create a separate store and pass it through Context. [Zustand with Next.js](https://zustand.docs.pmnd.rs/learn/guides/nextjs)

`stores/order-filters.tsx`

```tsx
'use client'

import { createContext, useContext, useState, type ReactNode } from 'react'

import type { OrderStatus } from '../types/order'

type OrderFilters = {
  status: OrderStatus
  setStatus: (status: OrderStatus) => void
}

const OrderFiltersContext = createContext<OrderFilters | null>(null)

export function OrderFiltersProvider({ children }: { children: ReactNode }) {
  const [status, setStatus] = useState<OrderStatus>('pending')

  return (
    <OrderFiltersContext.Provider value={{ status, setStatus }}>
      {children}
    </OrderFiltersContext.Provider>
  )
}

export function useOrderFilters() {
  const filters = useContext(OrderFiltersContext)
  if (filters === null) {
    throw new Error('useOrderFilters requires OrderFiltersProvider')
  }
  return filters
}
```

[Back to business modules](./modules.md)
