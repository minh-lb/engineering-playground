import "server-only";

import { io } from "next/cache";
import { cookies } from "next/headers";
import { cache } from "react";

import { backendOrigin } from "@/config/backend-origin";
import { createClient } from "@/lib/api/generated/client";
import { getSession } from "@/lib/api/generated/sdk.gen";
import type { GetSessionResponse } from "@/lib/api/generated/types.gen";
import { readGuestLocale } from "@/lib/i18n/server";

import { parseAuthUser } from "./parse-auth-session";

const sessionCookie = "ep_session";
type Session =
  | { kind: "authenticated"; user: GetSessionResponse["user"] }
  | { kind: "unauthenticated" }
  | { kind: "unavailable" };

export const readSession = cache(async (): Promise<Session> => {
  const token = (await cookies()).get(sessionCookie)?.value;
  if (!token) return { kind: "unauthenticated" };

  // Cookie data can be read during runtime prefetch; keep SDK I/O request-time only.
  await io();

  try {
    const locale = await readGuestLocale();
    const client = createClient({
      baseUrl: backendOrigin(),
      redirect: "error",
      signal: AbortSignal.timeout(5_000),
    });
    const { data, response } = await getSession({
      client,
      headers: { cookie: `${sessionCookie}=${encodeURIComponent(token)}`, "Accept-Language": locale },
      cache: "no-store",
    });

    if (response?.status === 401) return { kind: "unauthenticated" };
    const user = parseAuthUser(data);
    if (response?.ok && user) return { kind: "authenticated", user };
  } catch {
    // Do not treat a failed session check as an invalid session.
  }
  return { kind: "unavailable" };
});
