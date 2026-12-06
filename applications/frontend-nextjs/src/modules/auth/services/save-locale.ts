import { browserApiOptions } from "@/lib/api/browser-client";
import { updateAuthPreferences } from "@/lib/api/generated/sdk.gen";
import type { Locale } from "@/lib/i18n/locale";

import { parseAuthUser } from "./parse-auth-session";

export async function saveLocale(locale: Locale): Promise<void> {
  const { data, response } = await updateAuthPreferences({ ...browserApiOptions(locale), body: { locale } });
  if (response?.status !== 200 || parseAuthUser(data)?.preferredLocale !== locale) {
    throw new Error("Invalid language save response");
  }
}
