# Shared Components (`src/components/`)

Put reusable UI here. For example, a generic data table belongs here and order-specific columns and actions belong in the [orders module](./modules.md). [Component boundaries](../3-component-structure.md)

```text
src/
├── components/
│   ├── ui/
│   │   ├── button/
│   │   ├── input/
│   │   ├── select/
│   │   ├── dialog/
│   │   └── checkbox/
│   │
│   ├── forms/
│   │   ├── form-field/
│   │   ├── form-input/
│   │   └── form-select/
│   │
│   ├── layouts/
│   │   ├── header/
│   │   ├── sidebar/
│   │   ├── footer/
│   │   └── page-container/
│   │
│   ├── navigation/
│   │   ├── breadcrumb/
│   │   ├── pagination/
│   │   └── nav-menu/
│   │
│   ├── feedback/
│   │   ├── loading/
│   │   ├── empty-state/
│   │   ├── error-state/
│   │   └── confirm-dialog/
│   │
│   └── data-display/
│       ├── data-table/
│       ├── charts/
│       └── statistic-card/
```

| Directory | Contents |
| --- | --- |
| `ui/` | Basic controls and dialog components. |
| `forms/` | Form fields that combine labels, inputs, and feedback. |
| `layouts/` | Reusable screen layout elements composed from [`src/app/`](./app.md). |
| `navigation/` | Menus, breadcrumbs, and pagination. |
| `feedback/` | Loading, empty, error, and confirmation states. |
| `data-display/` | Tables, charts, and metric cards. |

[Back to the project structure](../1-project-structure.md)
