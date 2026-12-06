import "client-only";

import { createClient } from "@/lib/api/generated/client";
import type { Locale } from "@/lib/i18n/locale";

const client = createClient({
  baseUrl: "",
  credentials: "same-origin",
  redirect: "error",
});

export function browserApiOptions(locale: Locale, signal?: AbortSignal) {
  const timeout = AbortSignal.timeout(8_000);
  return {
    client,
    headers: { "Accept-Language": locale },
    signal: signal ? AbortSignal.any([signal, timeout]) : timeout,
  };
}
