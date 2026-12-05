---
name: api-doc-writer
description: Create, extend, and maintain OpenAPI 3.1 API documentation with consistent request/response contracts, reusable components, and realistic examples. Use when Codex needs to write new API docs, convert endpoint requirements into OpenAPI files, scaffold CRUD endpoint templates, standardize error models, or review and improve existing API specifications.
---

# Api Doc Writer

Build API documentation from requirements using OpenAPI-first design, then verify consistency and completeness before finalizing.

## Structure

Use this folder/file structure by default:

```text
openapi.yaml
components/
  <resource>/
    collection.yaml
    item.yaml
```

Apply these structure rules:

- Keep global metadata, shared params, shared schemas, and shared responses in `openapi.yaml`.
- Keep collection endpoints in `components/<resource>/collection.yaml` (`GET` list, `POST` create).
- Keep item endpoints in `components/<resource>/item.yaml` (`GET` detail, `PUT`, `PATCH`, `DELETE`).
- Reference component files from `paths` in `openapi.yaml` using `$ref`.
- Reuse shared `components.*` via `$ref`; avoid duplicated inline definitions across endpoint files.

## Workflow

Read `references/api-doc-workflow.md` before writing or updating specs.

1. Capture contract intent first.
- Extract resource names, lifecycle actions, filters, sort fields, pagination model, auth, and error behavior.
- Resolve ambiguity before writing paths or schemas.
- Prefer explicit business semantics over generic placeholder names.

2. Design reusable components before writing paths.
- Define shared `components.parameters`, `components.schemas`, and `components.responses`.
- Reuse schemas and responses by `$ref`; avoid copy-pasted inline blocks for repeated structures.
- Keep one error envelope model and map each status code to clear behavior.

3. Write endpoint docs with consistent operation contracts.
- For each operation, define `summary`, `description`, `operationId`, parameters, request body (if any), and responses.
- Include realistic request and response examples.
- Add headers like `ETag` and `Location` when optimistic locking or create flows require them.

4. Organize files for maintainability.
- Keep root metadata and components in `openapi.yaml`.
- Split path operations into `components/<resource>/*.yaml` and reference them from `paths`.
- Keep naming stable and predictable across resources.

5. Validate quality gates before returning.
- Read `references/openapi-quality-gates.md` and run every gate.
- Verify all `$ref` targets, required fields, and example payload coherence.
- Check endpoint coverage against requested scope (list/create/get/replace/patch/delete when CRUD is required).

## Repo Pattern (If Working In This Repository)

- Keep root spec in `openapi.yaml`.
- Store collection-level endpoints in `components/<resource>/collection.yaml`.
- Store item-level endpoints in `components/<resource>/item.yaml`.
- Mirror the existing response style: `success`, `data`, and optional `meta`.
- Maintain consistent auth and shared error response shapes, but only attach status codes that are relevant to each operation.

## Output Rules

- Produce valid OpenAPI 3.1 YAML.
- Keep all identifiers deterministic (`operationId`, component names, parameter names).
- Prefer concise but specific `description` text over verbose prose.
- Return changed files and summarize contract decisions and assumptions.
- Include unresolved assumptions as explicit follow-up questions.
