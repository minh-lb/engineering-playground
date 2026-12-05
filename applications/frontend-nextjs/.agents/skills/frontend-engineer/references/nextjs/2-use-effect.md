# Using `useEffect`

Use an Effect to synchronize props or state with an external system, such as a browser subscription, WebSocket, or non-React widget. Effects run on the client after React commits. [React `useEffect`](https://react.dev/reference/react/useEffect)

## Choose by purpose

| Pattern | Risk | Approach |
| --- | --- | --- |
| Store a derived list in an Effect | The old list can render first. Duplicating state adds another render and can drift. | Compute during render, e.g. `orders.filter((order) => order.status === status)`. Consider `useMemo` after measuring an expensive calculation. |
| Write from an Effect triggered by `shouldSubmit` | The write loses its direct connection to the submitted values and event. | Call the mutation in `onSubmit` and use its state for feedback. |
| Fetch directly in an Effect | You must handle cancellation, stale responses, cache, and loading. Parent-child fetching can form a waterfall. Effects skip server rendering. | Fetch in a Server Component for server-rendered data or use [React Query for client data](./project-structure/module-hooks.md). [Next.js fetching data](https://nextjs.org/docs/app/getting-started/fetching-data) |
| Reset all local state on an entity change | An Effect can first render with the old state. | Use an entity key, e.g. `<OrderEditor key={order.id} order={order} />`, to reset the subtree. [React state and keys](https://react.dev/learn/preserving-and-resetting-state) |
| Omit a reactive dependency | The callback can keep reading old props or state. | Keep `exhaustive-deps` enabled and restructure the Effect if it runs too often. [Dependency lint](https://react.dev/reference/eslint-plugin-react-hooks/lints/exhaustive-deps) |

[You Might Not Need an Effect](https://react.dev/learn/you-might-not-need-an-effect)

## When an Effect is needed

Give each Effect one synchronization task and declare all reactive values it reads. Clean up the exact subscription, connection, or timer that setup created. Cleanup runs before synchronization with new dependencies and on unmount. Development Strict Mode can run an extra setup and cleanup cycle. [Effect lifecycle](https://react.dev/reference/react/useEffect)

For example, listen for Escape only while a custom dialog is open.

```tsx
useEffect(() => {
  if (!isOpen) return

  function handleKeyDown(event: KeyboardEvent) {
    if (event.key === 'Escape') onClose()
  }

  window.addEventListener('keydown', handleKeyDown)
  return () => window.removeEventListener('keydown', handleKeyDown)
}, [isOpen, onClose])
```

[Back to Next.js coding rules](./0-nextjs.md)
