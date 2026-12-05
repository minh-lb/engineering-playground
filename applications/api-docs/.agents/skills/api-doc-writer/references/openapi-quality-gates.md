# OpenAPI Quality Gates

Run this checklist before finalizing any API documentation changes.

## 1) Coverage Gate

- Confirm every requested endpoint is documented.
- Confirm every documented endpoint has request/response contracts.
- Confirm CRUD tasks include all required operations.

## 2) Contract Gate

- Confirm every operation has `summary`, `operationId`, and status codes.
- Confirm `required` fields align with business rules.
- Confirm path and query parameters have explicit types and constraints.
- Confirm auth requirements are explicitly defined.

## 3) Reuse Gate

- Move repeated fields into `components.schemas`.
- Move repeated parameters into `components.parameters`.
- Move repeated error payloads into `components.responses`.
- Replace duplicate inline definitions with `$ref`.

## 4) Example Gate

- Add request examples for mutating operations (`POST`, `PUT`, `PATCH`).
- Add response examples for success and important failure states.
- Use realistic IDs, timestamps, enums, and numeric ranges.
- Ensure each example matches its schema exactly.

## 5) Consistency Gate

- Use one naming style for schema names and operation IDs.
- Keep status code handling consistent across endpoints.
- Keep pagination/filter/sort semantics consistent across list endpoints.
- Keep versioning and optimistic locking behavior consistent where used.

## 6) Integrity Gate

- Resolve every `$ref` path and pointer.
- Ensure no orphan schemas/components remain unused unless intentionally shared for future use.
- Ensure YAML parses cleanly and no duplicate keys exist.
