# Module Boundaries

Follow the project's established boundaries first; this is the default for the [modules layout](./1-project-structure.md).

- Routes compose module public views and providers. Modules own business-specific UI, hooks, types, services and state. Shared code is business-agnostic and never imports business modules.
- Other modules import only intentional public contracts or entry points, not internal components, stores, hooks or services. Within a module, import directly rather than through its own barrel.
- Keep dependencies acyclic. Move cross-module orchestration to a composing route or higher-level application module; extract genuinely shared contracts where appropriate. Do not create generic dumping grounds or reorganize unrelated modules.
- UI uses hooks/services through normal project patterns; data services do not import UI. Keep server-only and client-safe entry points separate.
- Add folders and abstractions only when a responsibility exists. Apply existing lint boundary checks and inspect changed imports for cycles.

Example: checkout composes orders and billing public contracts. Billing does not import the orders internal store; shared Button imports neither.
