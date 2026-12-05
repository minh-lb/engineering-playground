# API Documentation Workflow

Use this workflow when creating or updating API documentation from product or backend requirements.

## 1) Collect Input Contract

- Capture resource name and business scope.
- List required operations (`list`, `create`, `get`, `put`, `patch`, `delete`) when CRUD is required.
- Capture auth model (Bearer JWT, API key, public).
- Capture functional constraints:
  - filters
  - pagination
  - sort fields and allowed values
  - search behavior
  - optimistic locking and versioning
- Capture non-functional constraints:
  - rate limit behavior
  - common error model
  - idempotency expectations

## 2) Map Requirement To OpenAPI Structure

Use this mapping:

- API root metadata -> `openapi.yaml` (`openapi`, `info`, `servers`, `tags`, `security`)
- Shared request params -> `components.parameters`
- Reusable domain models -> `components.schemas`
- Shared errors -> `components.responses`
- Endpoint operations -> `paths` with `$ref` to `components/<resource>/*.yaml`

## 3) Build Components First

Create these artifacts before writing operations:

- resource id parameter (path)
- pagination/filter/sort/search parameters (query)
- base response envelope
- domain schemas (request + response)
- standard error envelope and error responses

Rule:
- if repeated >= 2 times, move to `components` and use `$ref`

## 4) Implement Endpoints

For each operation, define:

- `tags`
- `summary`
- `description`
- `operationId`
- `parameters`
- `requestBody` (if needed)
- `responses` with status mapping

Minimum status mapping guideline:

- success: `200`/`201`
- validation: `400`, `422`
- authn/authz: `401`, `403`
- resource/business conflict: `404`, `409`
- throttling: `429`
- server error: `500`

## 5) Add Realistic Examples

Add examples for:

- `POST`, `PUT`, `PATCH` request payload
- success response for every endpoint
- at least one failure example for business-critical endpoints

Example quality rules:

- IDs follow business pattern
- timestamps are ISO-8601
- enum values exist in schema
- example fields match schema types exactly

## 6) Run Quality Gates

Execute all checks in `openapi-quality-gates.md`:

- coverage
- contract correctness
- reuse
- examples
- consistency
- integrity

## 7) Final Output Contract

When finishing, return:

- changed file list
- key contract decisions (auth, versioning, error model)
- unresolved assumptions/questions that need confirmation
