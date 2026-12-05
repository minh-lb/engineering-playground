# Component Structure

**Default to one component per file for new code in this structure.** Preserve established conventions; do not split unrelated files. Declare components at module scope to preserve identity; cohesive helper components may share a file where local conventions allow. [React state and keys](https://react.dev/learn/preserving-and-resetting-state)

## Find the boundaries

- Extract a part with a distinct responsibility, interaction, or set of display states. Use responsibility and data needs to choose the boundary.
- Keep simple JSX, prop types, handlers and small helpers with their owner. Extract a controller/custom hook only for meaningful reusable or independently testable logic, or where project conventions require it. For example, `OrderStatusFilter` owns its label and select. [Thinking in React](https://react.dev/learn/thinking-in-react)

## Choose a directory

| Location | Responsibility |
| --- | --- |
| `app/…/page.tsx` | Receive route inputs and compose the view. |
| `modules/<module>/views/` | Assemble a screen and its providers. |
| `modules/<module>/components/` | Business-specific UI, including pieces used by one view. |
| `src/components/` | UI reusable across business modules. |

## Place state and props

Keep state with its owner. Lift shared state to the nearest common parent and pass values and callbacks through props. Use Context or a [module store](./project-structure/module-stores.md) for deeper sharing. Keep client-fetched API data in the existing query/cache solution (React Query in this example); use URL state for navigation or shareable filters when required. Set the client boundary where interactivity or browser APIs are required. A Server Component can compose Client Components. [Server and Client Components](https://nextjs.org/docs/app/getting-started/server-and-client-components)

## Orders module example

```text
src/modules/orders/
├── components/
│   ├── order-status-filter.tsx
│   ├── orders-list.tsx
│   └── order-status-badge.tsx
└── views/
    └── order-list-view.tsx
```

`OrderListView` imports the filter and list and mounts their shared filter provider. `OrdersList` reads the filter, calls `useOrders(cacheScope, status)`, and renders `OrderStatusBadge` per row. [View](./project-structure/module-views.md) · [Components](./project-structure/module-components.md)

[Back to Next.js coding rules](./0-nextjs.md)
