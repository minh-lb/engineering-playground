import { Alert } from "antd";
import { redirect } from "next/navigation";
import type { ReactNode } from "react";

import { messages } from "@/lib/i18n/messages";
import { readGuestLocale } from "@/lib/i18n/server";
import { LocaleProvider } from "@/providers/locale-provider";
import { AccountMenu } from "../components/account-menu";
import { LanguageSelector } from "../components/language-selector";
import { PrivateShell } from "../components/private-shell";
import { readSession } from "../services/session";
import { authRoutes } from "../utils/auth-routes";

export async function PrivateView({ children }: { children: ReactNode }) {
  const session = await readSession();
  if (session.kind === "unauthenticated") redirect(authRoutes.login);

  if (session.kind === "unavailable") {
    const locale = await readGuestLocale();
    return (
      <LocaleProvider locale={locale}>
        <main className="page-shell" lang={locale}>
          <Alert type="error" showIcon title={messages[locale].common.sessionUnavailable} />
        </main>
      </LocaleProvider>
    );
  }

  const locale = session.user.preferredLocale;

  return (
    <LocaleProvider locale={locale}>
      <PrivateShell
        locale={locale}
        canViewAuditLogs={session.user.canViewAuditLogs}
        controls={(
          <>
            <LanguageSelector locale={locale} signedIn />
            <AccountMenu locale={locale} name={session.user.displayName} email={session.user.email} />
          </>
        )}
      >
        {children}
      </PrivateShell>
    </LocaleProvider>
  );
}
