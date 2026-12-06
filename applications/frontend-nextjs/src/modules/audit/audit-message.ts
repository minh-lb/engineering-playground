import type { AuditSummary } from "@/lib/api/generated/types.gen";
import type { Locale } from "@/lib/i18n/locale";

import { auditText } from "./audit-text";

type EventDetails = Pick<AuditSummary, "action" | "eventName" | "resourceType" | "status">;

export function auditMessage(row: EventDetails, locale: Locale) {
  const t = auditText[locale];
  const specialized = row.eventName && Object.hasOwn(t.eventMessages, row.eventName)
    ? t.eventMessages[row.eventName as keyof typeof t.eventMessages]
    : undefined;
  const action = t.actions[row.action];
  const phrase = specialized ?? (
    row.action === "LOGIN" || row.action === "LOGOUT"
      ? action
      : `${action} ${t.resources[row.resourceType].toLocaleLowerCase(locale)}`
  );
  return `${phrase}: ${t.statuses[row.status]}`;
}
