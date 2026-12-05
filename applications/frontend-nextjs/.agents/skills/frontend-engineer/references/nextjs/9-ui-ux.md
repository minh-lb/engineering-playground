# UI/UX and Browser Verification

Follow approved design, existing UI library, tokens, typography, spacing and responsive conventions. Reuse controls; do not invent a design system or install a UI library without a project decision.

- Represent loading, empty, success, error, disabled, denied and retry states as relevant. Preserve safe content and input on recoverable errors. Never expose private stale content after access loss.
- Use semantic HTML, accessible names, keyboard interaction and visible focus. Dialogs manage initial focus, Escape and focus restoration via existing accessible primitives. Associate errors and status feedback; do not rely solely on color. Follow project accessibility target, or relevant WCAG 2.2 AA practices if absent.
- Adapt at meaningful breakpoints, including narrow screens, long text, zoom and overflow. Avoid clipped controls and accidental horizontal scrolling; preserve accessible touch targets.
- Verify the running route using real interactions and representative desktop/mobile viewports when available. Check keyboard navigation, focus, states and contrast as relevant. Compare to approved design references when provided; capture meaningful discrepancies. Automated scans supplement manual checks.
- Report actual environment and evidence. If browser/design reference is unavailable, record the gap; do not claim visual parity or WCAG conformance from static checks.

[WCAG 2.2](https://www.w3.org/TR/WCAG22/) · [Testing](./6-testing.md)
