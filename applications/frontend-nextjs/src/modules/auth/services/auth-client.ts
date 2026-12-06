import { createClient } from "@/lib/api/generated/client";
import { login, logout, updateAuthPreferences } from "@/lib/api/generated/sdk.gen";
import type { LoginData } from "@/lib/api/generated/types.gen";
import type { Locale } from "@/lib/i18n/locale";

const browserClient = createClient({ baseUrl: "", credentials: "same-origin" });

export type Credentials = LoginData["body"];

function options(locale: Locale) {
  return { client: browserClient, headers: { "Accept-Language": locale } };
}

export async function signIn(body: Credentials, locale: Locale) {
  if (process.env.NODE_ENV === "development" && process.env.NEXT_PUBLIC_AUTH_MOCK === "true") {
    const { mockSignIn } = await import("./mocks/auth");
    return mockSignIn(body);
  }
  const { response } = await login({ ...options(locale), body });
  return { status: response?.status, preview: false };
}

export async function signOut(locale: Locale) {
  const { response } = await logout(options(locale));
  if (response?.status !== 204 && response?.status !== 401) throw new Error("Sign-out failed");
}

export async function saveLocale(locale: Locale) {
  const { data, response } = await updateAuthPreferences({ ...options(locale), body: { locale } });
  if (!response?.ok || data?.user.preferredLocale !== locale) throw new Error("Language save failed");
}
