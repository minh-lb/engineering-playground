"use client";

import createClient from "openapi-fetch";
import type { paths } from "@/app/_generated/openapi";
import { authPaths } from "./paths";

const auth = createClient<paths>({ credentials: "same-origin" });

export type Credentials = paths["/api/auth/login"]["post"]["requestBody"]["content"]["application/json"];

export async function signIn(credentials: Credentials) {
  const { response } = await auth.POST(authPaths.login, { body: credentials });
  return response.status;
}

export async function signOut() {
  const { response } = await auth.POST(authPaths.logout);
  return response.status === 204 || response.status === 401;
}
