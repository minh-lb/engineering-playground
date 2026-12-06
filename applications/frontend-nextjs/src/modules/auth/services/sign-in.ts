import { browserApiOptions } from "@/lib/api/browser-client";
import { login } from "@/lib/api/generated/sdk.gen";
import type { LoginData } from "@/lib/api/generated/types.gen";
import type { Locale } from "@/lib/i18n/locale";
import { isMockApiEnabled } from "@/utils/is-mock-api-enabled";

import { parseAuthUser } from "./parse-auth-session";

export type Credentials = LoginData["body"];

export async function signIn(body: Credentials, locale: Locale) {
  if (isMockApiEnabled(process.env.NEXT_PUBLIC_AUTH_MOCK)) {
    const { mockSignIn } = await import("./mocks/auth");
    return mockSignIn(body);
  }

  const { data, response } = await login({ ...browserApiOptions(locale), body });
  if (response?.status === 200 && !parseAuthUser(data)) {
    throw new Error("Invalid sign-in response");
  }
  return { status: response?.status, preview: false };
}
