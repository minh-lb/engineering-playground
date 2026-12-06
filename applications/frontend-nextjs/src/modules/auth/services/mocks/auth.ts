import type {
  GetSessionResponse,
  LoginData,
  LoginResponse,
  UpdateAuthPreferencesData,
  UpdateAuthPreferencesResponse,
} from "@/lib/api/generated/types.gen";

const user: LoginResponse["user"] = {
  id: "a6b24d9c-ed71-4476-84fb-f8d06c35a482",
  email: "mock@playground.local",
  displayName: "Mock Learner",
  preferredLocale: "vi",
  canViewAuditLogs: false,
};

export async function mockSignIn(body: LoginData["body"]) {
  return body.email.toLowerCase() === user.email && body.password === "Playground-mock-2026!"
    ? { status: 200, preview: true, data: { user: { ...user } } satisfies LoginResponse }
    : { status: 401, preview: true };
}

// Isolated UI/test adapter. Nothing in the protected Server Component imports it;
// there is no cookie or network API, and each scenario owns its state.
export function createAuthMock() {
  let currentUser: GetSessionResponse["user"] | undefined;

  return {
    async signIn(body: LoginData["body"]) {
      const result = await mockSignIn(body);
      if (result.data) currentUser = { ...result.data.user };
      return result;
    },

    async getSession() {
      return currentUser
        ? { status: 200, data: { user: { ...currentUser } } satisfies GetSessionResponse }
        : { status: 401 };
    },

    async savePreferences(body: UpdateAuthPreferencesData["body"]) {
      if (!currentUser) return { status: 401 };
      currentUser = { ...currentUser, preferredLocale: body.locale };
      return {
        status: 200,
        data: { user: { ...currentUser } } satisfies UpdateAuthPreferencesResponse,
      };
    },

    async signOut() {
      currentUser = undefined;
      return { status: 204 };
    },
  };
}
