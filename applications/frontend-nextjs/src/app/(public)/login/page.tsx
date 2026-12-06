import { Suspense } from "react";

import { messages } from "@/lib/i18n/messages";
import { readGuestLocale } from "@/lib/i18n/server";
import { LoginView } from "@/modules/auth";

export async function generateMetadata() {
  const locale = await readGuestLocale();
  return { title: `${messages[locale].login.login} | Engineering Playground` };
}

export default function LoginPage({ searchParams }: PageProps<"/login">) {
  return (
    <Suspense fallback={<main className="login-shell">Engineering Playground</main>}>
      <LoginView searchParams={searchParams} />
    </Suspense>
  );
}
