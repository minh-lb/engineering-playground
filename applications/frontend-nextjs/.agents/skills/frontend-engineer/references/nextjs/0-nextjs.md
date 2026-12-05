# Next.js Coding Rules

Use installed versions, router, runtime and existing conventions. The examples are App Router defaults, not a mandate to migrate or introduce libraries.

## Imports

Put installed packages first, then project imports, with a blank line between groups unless the project's formatter or lint rules specify otherwise. Directives precede imports. Apply to type imports, aliases, relative imports and project CSS.

## React

- Default to one top-level React component per file for new code in this structure. Preserve existing conventions; extract by responsibility, not arbitrary line count. [Component structure](./3-component-structure.md)
- Use effects for external synchronization, derive values in render and handle user actions in event handlers. [Effects](./2-use-effect.md)
- Keep state local; use URL state for shareable/navigation-relevant filters when required. Do not mirror server data into UI stores.

## Routing and data

- App Router: default to Server Components where suitable; use the smallest useful client boundary. Fetch from the owning server service directly when appropriate. Use Server Actions or Route Handlers when the contract calls for them; validate and authorize each boundary. Pages Router: use its supported data fetching and API routes. [Implementation](./4-codebase-implementation.md)
- For client fetching prefer the installed query/cache solution and SDK or HTTP client. React Query and Axios are examples, not mandatory dependencies. Scope private caches and invalidate affected data after writes. [Security](./11-security.md)
- Follow [structure](./1-project-structure.md) and [module boundaries](./7-module-boundaries.md). Keep secrets out of client modules and serialized props.
- Handle loading, empty, error, permission and pending states. Use semantic controls and accessible labels. [UI/UX](./9-ui-ux.md)
- For forms use approved validation and safe submission. [Forms](./8-forms-and-validation.md)
- Avoid needless client JavaScript, hydration mismatches and request waterfalls. [Performance](./10-performance.md)

Use [testing](./6-testing.md) for behavioral evidence; select relevant checks, not every reference.
