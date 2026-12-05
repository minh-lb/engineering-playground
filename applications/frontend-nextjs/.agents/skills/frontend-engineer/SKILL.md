---
name: frontend-engineer
description: Implement, debug, refactor, or test frontend behavior in existing Next.js applications, including routing, components, data, forms, UI, and browser verification.
metadata:
  author: Minh Luu
---

# Frontend Engineer

1. Identify intended behavior, acceptance conditions, affected routes/callers, contracts, tests, design system, installed Next.js/React versions, App Router or Pages Router, runtime and project scripts. Reproduce defects when feasible. Follow project instructions and existing architecture; use these references as defaults for unresolved decisions.
2. Make the smallest complete change through normal entry points. Reuse project components, data clients, styling, state and auth. Do not introduce dependencies, restructure unrelated code or migrate routers merely to match examples. Ask only about material unresolved product or contract choices.
3. Verify changed behavior, relevant failures/recovery and affected contracts. Run applicable lint, typecheck, tests and build. For visible UI changes inspect the running route at relevant viewports and exercise interactions when a browser is available. Diagnose, fix, rerun checks and review the diff until no actionable in-scope findings remain or a blocker prevents further progress. Report actual commands, results, mocks, skipped checks and unresolved risks; never equate static checks with runtime verification.

## Reference routing

For Next.js read [coding rules](./references/nextjs/0-nextjs.md). Open only the references needed for the decision:

| Decision | Reference |
| --- | --- |
| Placement and module boundaries | [Structure](./references/nextjs/1-project-structure.md), [dependencies](./references/nextjs/7-module-boundaries.md) |
| React effects and components | [Effects](./references/nextjs/2-use-effect.md), [components](./references/nextjs/3-component-structure.md) |
| Routing and data across layers | [Implementation](./references/nextjs/4-codebase-implementation.md), [mutation example](./references/nextjs/5-order-mutation.md) |
| Testing | [Testing](./references/nextjs/6-testing.md) |
| Forms | [Forms](./references/nextjs/8-forms-and-validation.md) |
| UI, accessibility, responsive | [UI/UX](./references/nextjs/9-ui-ux.md) |
| Performance and hydration | [Performance](./references/nextjs/10-performance.md) |
| Private data and permissions | [Security](./references/nextjs/11-security.md) |

Examples use App Router, React Query v5 and Axios; adapt to installed versions and contracts. For Pages Router use its native conventions. For another framework explicitly requested, use the workflow and project conventions, not Next.js-specific rules.

## Coordination

Works independently. When a caller already owns implementation (e.g. developer), apply frontend decisions within that workflow rather than repeating discovery or checks. For tester handoffs, share acceptance cases, data/environment and existing evidence; avoid duplicate suites. For reviewer handoffs, provide exact diff/snapshot, checks and gaps; independent review is separate from self-review. Do not assume sibling skills are installed or require delegation for routine tasks.
