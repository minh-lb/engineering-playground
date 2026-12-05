# App Router (`src/app/`)

```text
src/app/
├── (public)/
│   ├── login/
│   │   └── page.tsx
│   └── layout.tsx
├── (private)/
│   ├── <page 1>/
│   │   └── page.tsx
│   ├── <page 2>/
│   │   └── page.tsx
│   ├── <page ...>/
│   │   └── page.tsx
│   └── layout.tsx
├── layout.tsx
├── page.tsx
├── loading.tsx
├── error.tsx
├── not-found.tsx
└── globals.css
```

| Path | Role |
| --- | --- |
| `(public)/` | Pages accessible before sign-in. `login/page.tsx` serves `/login`. |
| `(private)/` | Groups pages that require sign-in. Enforce authorization at the server-side data or action boundary. |
| Group `layout.tsx` | Layout shared by routes in that group. |
| Root `layout.tsx` | App-level `<html>`, `<body>`, styles, and providers. |
| `page.tsx` | Renders the folder's URL. Root `app/page.tsx` serves `/`. |
| `loading.tsx` | Fallback while route content loads. |
| `error.tsx` | Fallback for failures covered by the route's error boundary. |
| `not-found.tsx` | Handles `notFound()`. The root file also handles unmatched URLs. |
| `globals.css` | Global styles imported in the root layout. |

Route group names are omitted from URLs. Compose a route from a [module view](./module-views.md), e.g. `(private)/orders/page.tsx` renders the orders view. [App Router conventions](https://nextjs.org/docs/app/getting-started/project-structure) · [Authorization in Next.js](https://nextjs.org/docs/app/guides/authentication#authorization)

[Back to the project structure](../1-project-structure.md)
