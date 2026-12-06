import type { catalogVi } from "@/lib/i18n/messages/catalog";
import { CatalogRequestError } from "../services/catalog-api";

export function describeError(error: unknown, fallback: string, t: typeof catalogVi) {
  if (!(error instanceof CatalogRequestError)) return fallback;
  if (error.status === 401) return t.sessionExpired;
  return error.detail ?? fallback;
}

export function isNotFound(error: unknown) {
  return error instanceof CatalogRequestError && error.status === 404;
}
