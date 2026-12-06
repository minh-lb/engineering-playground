import "client-only";

import { browserApiOptions } from "@/lib/api/browser-client";
import { getAuditLog, listAuditLogs } from "@/lib/api/generated/sdk.gen";
import type { ListAuditLogsData } from "@/lib/api/generated/types.gen";
import type { Locale } from "@/lib/i18n/locale";

export type AuditFilters = NonNullable<ListAuditLogsData["query"]>;

export async function readAuditPage(locale: Locale, query: AuditFilters, signal: AbortSignal) {
  const options = browserApiOptions(locale);
  const result = await listAuditLogs({
    ...options, query, cache: "no-store",
    signal: AbortSignal.any([signal, options.signal]),
  });
  if (!result.data) throw new Error("AUDIT_LIST_UNAVAILABLE");
  return result.data;
}

export async function readAuditDetail(locale: Locale, id: string, signal: AbortSignal) {
  const options = browserApiOptions(locale);
  const result = await getAuditLog({
    ...options, path: { id }, cache: "no-store",
    signal: AbortSignal.any([signal, options.signal]),
  });
  if (!result.data) throw new Error("AUDIT_DETAIL_UNAVAILABLE");
  return result.data;
}
