import { browserApiOptions } from "@/lib/api/browser-client";
import { logout } from "@/lib/api/generated/sdk.gen";
import type { Locale } from "@/lib/i18n/locale";

export async function signOut(locale: Locale): Promise<void> {
  const { response } = await logout(browserApiOptions(locale));
  // An already-ended session satisfies sign-out.
  if (response?.status !== 204 && response?.status !== 401) {
    throw new Error("Sign-out failed");
  }
}
