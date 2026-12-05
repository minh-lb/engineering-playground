# Implementing Next.js Features

Use for changes spanning layers; for localized changes follow the [skill workflow](../../SKILL.md).

1. Locate the entry point. Read manifests, lockfile, runtime, scripts, router and comparable features. Establish permitted roles, inputs, outputs and failure behavior from the contract.
2. Compose routes using the existing router and module boundaries. Preserve direct navigation, reload and shared layouts. Use the design system, state owner and component conventions.
3. Choose data ownership and mutation mechanism before introducing code.
4. Wire interactions, loading, empty, failure, recovery and authorization. Apply [forms](./8-forms-and-validation.md), [UI/UX](./9-ui-ux.md) and [security](./11-security.md) as relevant.

| Need | Prefer when supported by the installed version |
| --- | --- |
| App Router server-rendered read | Server Component calling authorized server-side data/service directly; parallelize independent reads. |
| Interactive client fetching, polling or shared cache | Existing client query solution and API client. [React Query example](./project-structure/module-hooks.md). |
| App Router form or server-owned write | Existing Server Action pattern if appropriate; validate inputs, authorize the object/action and revalidate affected server data. |
| HTTP contract, external clients or existing backend | Route Handler or existing API/SDK; keep credentials and validation at trusted boundaries. |
| Pages Router | Existing getServerSideProps, getStaticProps, API routes or client fetching as required. Do not mix App Router-only APIs. |

Define freshness and private cache scope explicitly for the installed version. For writes, invalidate affected client query keys and/or revalidate affected server caches using supported APIs; a route refresh alone may not invalidate every cache. Handle concurrent writes, ambiguous failures and stale reads. [Mutation example](./5-order-mutation.md)

## Verify before handoff

- Map affected requirements and distinct reachable outcomes to the lowest layer that proves them; scale depth by change and risk. [Coverage rules](./6-testing.md#cover-every-reachable-case)
- Test normal route, empty/error/recovery, direct navigation and reload as relevant. For access changes test allowed and denied identities, including direct server requests; verify persistence against a test API and data store.
- For private caches test identity/tenant changes, read denial/recovery, expired sessions and late responses. Distinguish filter-specific from module-wide denial and read from write permissions.
- For visible changes inspect a running route at relevant viewports, keyboard paths and loading/error states where practical. Record unavailable browser checks.
- Use app mocks with next dev, or HTTP interception/test APIs for production-build E2E. Report mock vs real API evidence separately. [Mock configuration](./project-structure/shared-source.md#mock-api)
- Run relevant lint, typecheck, tests and build. Diagnose, fix and rerun; report actual results and gaps.

The [orders example](./project-structure/modules.md) illustrates an App Router/client-cache flow, not a complete authentication or backend implementation.
