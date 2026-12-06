import { Suspense } from "react";
import { redirect } from "next/navigation";

import { AuditView } from "@/modules/audit/audit-view";
import { readSession } from "@/modules/auth/services/session";
import Loading from "../loading";

async function AuthorizedAuditView() {
  const session = await readSession();
  if (session.kind !== "authenticated") redirect("/login");
  if (!session.user.canViewAuditLogs) redirect("/dashboard");
  return <AuditView userId={session.user.id} />;
}

export default function AuditLogsPage() {
  return (
    <Suspense fallback={<Loading />}>
      <AuthorizedAuditView />
    </Suspense>
  );
}
