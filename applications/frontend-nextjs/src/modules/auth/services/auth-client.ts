import { createClient } from "@/lib/api/generated/client";
import { login, logout } from "@/lib/api/generated/sdk.gen";
import type { LoginData } from "@/lib/api/generated/types.gen";

const browserClient = createClient({ baseUrl: "", credentials: "same-origin" });

export type Credentials = LoginData["body"];

export async function signIn(body: Credentials) {
  const { response } = await login({ client: browserClient, body });
  return response?.status;
}

export async function signOut() {
  const { response } = await logout({ client: browserClient });
  return response?.status === 204 || response?.status === 401;
}
