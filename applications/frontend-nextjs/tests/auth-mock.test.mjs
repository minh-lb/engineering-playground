import assert from "node:assert/strict";
import test from "node:test";

import { createAuthMock, mockSignIn } from "../src/modules/auth/services/mocks/auth.ts";
import { isMockApiEnabled } from "../src/utils/is-mock-api-enabled.ts";

test("mock credentials yield a deterministic typed preview without a session", async () => {
  const body = { email: "mock@playground.local", password: "Playground-mock-2026!" };
  const preview = await mockSignIn(body);

  assert.deepEqual(preview, await mockSignIn(body));
  assert.deepEqual(preview, {
    status: 200,
    preview: true,
    data: {
      user: {
        id: "a6b24d9c-ed71-4476-84fb-f8d06c35a482",
        email: body.email,
        displayName: "Mock Learner",
        preferredLocale: "vi",
        canViewAuditLogs: false,
      },
    },
  });
});

test("mock failure does not pretend to authenticate a real/demo account", async () => {
  assert.deepEqual(await mockSignIn({ email: "mock@playground.local", password: "wrong" }), {
    status: 401,
    preview: true,
  });
  assert.deepEqual(await mockSignIn({ email: "local@playground.local", password: "Playground-local-2026!" }), {
    status: 401,
    preview: true,
  });
});


test("each mock scenario isolates session and saved language, and invalidates on logout", async () => {
  const first = createAuthMock();
  const second = createAuthMock();
  assert.deepEqual(await first.getSession(), { status: 401 });
  assert.deepEqual(await first.savePreferences({ locale: "en" }), { status: 401 });

  await first.signIn({ email: "mock@playground.local", password: "Playground-mock-2026!" });
  assert.equal((await first.getSession()).data.user.preferredLocale, "vi");
  assert.equal((await first.savePreferences({ locale: "en" })).data.user.preferredLocale, "en");
  assert.equal((await first.getSession()).data.user.preferredLocale, "en");
  assert.deepEqual(await second.getSession(), { status: 401 });

  assert.deepEqual(await first.signOut(), { status: 204 });
  assert.deepEqual(await first.getSession(), { status: 401 });
});

test("mock mode requires an explicit opt-in and never runs in production", () => {
  const environment = process.env.NODE_ENV;
  const flag = process.env.NEXT_PUBLIC_AUTH_MOCK;
  try {
    process.env.NODE_ENV = "development";
    delete process.env.NEXT_PUBLIC_AUTH_MOCK;
    assert.equal(isMockApiEnabled(), false);
    process.env.NEXT_PUBLIC_AUTH_MOCK = "true";
    assert.equal(isMockApiEnabled(), true);
    process.env.NODE_ENV = "production";
    assert.equal(isMockApiEnabled(), false);
  } finally {
    if (environment === undefined) delete process.env.NODE_ENV;
    else process.env.NODE_ENV = environment;
    if (flag === undefined) delete process.env.NEXT_PUBLIC_AUTH_MOCK;
    else process.env.NEXT_PUBLIC_AUTH_MOCK = flag;
  }
});
