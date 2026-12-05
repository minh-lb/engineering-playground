# Forms and Validation

Use existing form controls, schema and form library or native form behavior. Do not add a dependency solely to match an example.

- Derive fields, defaults, constraints, messages and conditional requirements from approved contracts. Client validation aids feedback; server validation and authorization are authoritative.
- Use semantic form/label/button elements, meaningful input types and accessible error descriptions. Associate errors with fields and focus the first invalid field or appropriate summary. Support keyboard submission.
- Keep state local unless workflow/navigation requires sharing. Preserve valid input after recoverable errors; reset only at the intended success/entity-change boundary.
- Submit from a user action or supported Server Action. Prevent duplicates, show pending feedback, distinguish field, permission, conflict and transport errors. A timeout does not prove failure: reconcile authoritative state before retry or use a backend-supported idempotency contract.
- Map typed payloads deliberately; do not trust hidden ownership, price or permission fields. Confirm success and refresh affected data.
- Verify valid/invalid/boundary input, conditional fields, server errors, preserved values, keyboard/focus, duplicate submit and relevant concurrent changes at the lowest proving layer.

[Implementation](./4-codebase-implementation.md) · [Security](./11-security.md) · [Testing](./6-testing.md)
