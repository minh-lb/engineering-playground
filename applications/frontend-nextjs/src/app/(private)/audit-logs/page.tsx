import { Suspense } from "react";
import { redirect } from "next/navigation";

import { readGuestLocale } from "@/lib/i18n/server";
import { SessionUnavailableAlert } from "@/modules/auth/components/session-unavailable-alert";
import { AuditView } from "@/modules/audit/audit-view";
import { readSession } from "@/modules/auth/services/session";
import { authRoutes } from "@/modules/auth/utils/auth-routes";
import Loading from "../loading";

async function AuthorizedAuditView() {
  const session = await readSession();
  if (session.kind === "unauthenticated") redirect(authRoutes.login);
  if (session.kind === "unavailable") {
    // Client-side navigation can reuse the private layout. The page still needs
    // its own safe error state instead of treating an outage as an expired session.
    return <SessionUnavailableAlert locale={await readGuestLocale()} />;
  }
  if (!session.user.canViewAuditLogs) redirect(authRoutes.dashboard);
  return <AuditView userId={session.user.id} />;
}

export default function AuditLogsPage() {
  return (
    <Suspense fallback={<Loading />}>
      <AuthorizedAuditView />
    </Suspense>
  );
}
