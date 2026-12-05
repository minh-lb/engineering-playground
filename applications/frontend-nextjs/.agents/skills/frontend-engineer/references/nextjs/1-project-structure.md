# Project Structure

Default App Router layout for new code when the project has no established convention. Preserve existing paths and router; create directories only as needed. See [module dependencies](./7-module-boundaries.md).

```text
nextjs-project/
├── public/
├── src/
│   ├── app/
│   ├── modules/
│   ├── components/
│   ├── hooks/
│   ├── lib/
│   ├── config/
│   ├── providers/
│   ├── stores/
│   ├── types/
│   └── utils/
├── tests/
│   └── e2e/
└── README.md
```

| Area | Contents |
| --- | --- |
| [App Router](./project-structure/app.md) | Routes, groups, layouts, and special files. |
| [Business modules](./project-structure/modules.md) | UI, services, and state grouped by business area. |
| [Shared components](./project-structure/components.md) | Reusable UI and its directory categories. |
| [Shared source code](./project-structure/shared-source.md) | App-wide hooks, integrations, configuration, providers, stores, types, and utilities. |
| [Assets, tests, and README](./project-structure/project-root.md) | Static assets, E2E tests, and run instructions. |
