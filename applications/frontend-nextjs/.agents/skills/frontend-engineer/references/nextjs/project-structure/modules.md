# Business Modules (`src/modules/`)

Group code by business area and add directories as needed. Preserve existing conventions; see [module boundaries](../7-module-boundaries.md).

```text
src/modules/
└── <module name>/
    ├── services/
    │   └── mocks/
    ├── components/
    ├── hooks/
    ├── stores/
    ├── types/
    ├── utils/
    ├── views/
    └── index.ts
```

| Directory or file | Responsibility |
| --- | --- |
| [`services/`](./module-service.md) | API calls and response mapping. |
| [`services/mocks/`](./module-service.md#mock-data) | Sample data and simulated API responses. |
| [`components/`](./module-components.md) | Business-specific UI. |
| [`hooks/`](./module-hooks.md) | Hooks for module logic. |
| [`stores/`](./module-stores.md) | Shared module UI state. |
| [`types/`](./module-types.md) | Business data and service input types. |
| [`utils/`](./module-utils.md) | Helpers for module rules. |
| [`views/`](./module-views.md) | Screens composed for routes. |
| [`index.ts`](./module-index.md) | Public module exports. |

Example paths are relative to `src/modules/orders/` unless they begin with `src/`.

[Back to the project structure](../1-project-structure.md)
