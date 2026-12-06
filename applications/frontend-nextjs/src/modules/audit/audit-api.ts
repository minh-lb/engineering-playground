import "client-only";

import { browserApiOptions } from "@/lib/api/browser-client";
import { getAuditLog, listAuditLogs } from "@/lib/api/generated/sdk.gen";
import type { ListAuditLogsData } from "@/lib/api/generated/types.gen";
import type { Locale } from "@/lib/i18n/locale";

export type AuditFilters = NonNullable<ListAuditLogsData["query"]>;

export async function readAuditPage(locale: Locale, query: AuditFilters, signal: AbortSignal) {
  const result = await listAuditLogs({
    ...browserApiOptions(locale, signal), query, cache: "no-store",
  });
  if (!result.data) throw new Error("AUDIT_LIST_UNAVAILABLE");
  return result.data;
}

export async function readAuditDetail(locale: Locale, id: string, signal: AbortSignal) {
  const result = await getAuditLog({
    ...browserApiOptions(locale, signal), path: { id }, cache: "no-store",
  });
  if (!result.data) throw new Error("AUDIT_DETAIL_UNAVAILABLE");
  return result.data;
}
