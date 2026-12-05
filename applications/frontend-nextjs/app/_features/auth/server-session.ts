import "server-only";

import createClient from "openapi-fetch";
import { cookies } from "next/headers";
import { cache } from "react";
import type { paths } from "@/app/_generated/openapi";
import { backendOrigin } from "./backend-origin";
import { authPaths } from "./paths";

const sessionCookie = "ep_session";
type SessionUser = paths["/api/auth/session"]["get"]["responses"][200]["content"]["application/json"]["user"];
type Session =
  | { kind: "authenticated"; user: SessionUser }
  | { kind: "unauthenticated" }
  | { kind: "unavailable" };

export const readSession = cache(async (): Promise<Session> => {
  const token = (await cookies()).get(sessionCookie)?.value;
  if (!token) return { kind: "unauthenticated" };

  try {
    const client = createClient<paths>({
      baseUrl: backendOrigin(),
      redirect: "error",
      signal: AbortSignal.timeout(5_000),
    });
    const { data, response } = await client.GET(authPaths.session, {
      headers: { cookie: `${sessionCookie}=${encodeURIComponent(token)}` },
      cache: "no-store",
    });

    if (response.status === 401) return { kind: "unauthenticated" };
    if (
      response.ok &&
      typeof data?.user?.id === "string" &&
      typeof data.user.email === "string" &&
      typeof data.user.displayName === "string"
    ) {
      return { kind: "authenticated", user: data.user };
    }
  } catch {
    // Do not treat a failed session check as an invalid session.
  }
  return { kind: "unavailable" };
});
