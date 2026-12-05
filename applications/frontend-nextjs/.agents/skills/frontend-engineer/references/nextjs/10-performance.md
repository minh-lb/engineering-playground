# Frontend Performance

Preserve behavior and measure meaningful regressions; avoid speculative optimization.

- App Router: use Server Components where suitable and minimize client import graphs. Client Components may prerender; avoid browser globals during server render, use deterministic initial markup, and resolve rather than suppress hydration errors.
- Fetch independent data concurrently; avoid request waterfalls and unnecessary self-HTTP calls. Use supported streaming/loading boundaries and established freshness/cancellation rules.
- Keep state close to its owner; derive values instead of duplicating state. Add memoization, dynamic import, virtualization or caching for demonstrated cost or established constraints, not by default.
- Use supported Next.js image, font and navigation features where suitable; reserve image dimensions and avoid needless JavaScript. Keep private cache isolation intact.
- For performance-sensitive changes compare before/after production-like build, bundle or browser trace and relevant metrics (e.g. LCP, INP, CLS) under comparable conditions. Do not claim improvement without measurements.

[Production checklist](https://nextjs.org/docs/app/guides/production-checklist) · [Testing](./6-testing.md)
