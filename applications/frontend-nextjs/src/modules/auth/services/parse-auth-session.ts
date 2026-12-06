import type { AuthUser } from "@/lib/api/generated/types.gen";
import { isLocale } from "@/lib/i18n/locale";

function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

export function parseAuthUser(data: unknown): AuthUser | null {
  if (!isObject(data) || !isObject(data.user)) return null;
  const { id, email, displayName, preferredLocale } = data.user;
  if (
    typeof id !== "string" || id.trim() === "" ||
    typeof email !== "string" || email.trim() === "" ||
    typeof displayName !== "string" ||
    !isLocale(preferredLocale)
  ) return null;
  return { id, email, displayName, preferredLocale, canViewAuditLogs: data.user.canViewAuditLogs === true };
}
