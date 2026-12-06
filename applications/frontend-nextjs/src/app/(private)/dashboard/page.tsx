import { Card } from "antd";
import { redirect } from "next/navigation";

import { messages } from "@/lib/i18n/messages";
import { readGuestLocale } from "@/lib/i18n/server";
import { authRoutes } from "@/modules/auth";
import { readSession } from "@/modules/auth/server";

// A private page must wait for its per-request session check.
export const instant = false;

export async function generateMetadata() {
  const session = await readSession();
  const locale = session.kind === "authenticated" ? session.user.preferredLocale : await readGuestLocale();
  return { title: `${messages[locale].dashboard.dashboard} | Engineering Playground` };
}

export default async function DashboardPage() {
  // Verify again at the data consumer; App Router can reuse layouts on navigation.
  const session = await readSession();
  if (session.kind === "unauthenticated") redirect(authRoutes.login);
  if (session.kind !== "authenticated") return null;

  const { dashboard: tDashboard } = messages[session.user.preferredLocale];
  return (
    <section aria-labelledby="dashboard-title">
      <Card>
        <h1 id="dashboard-title">{tDashboard.dashboard}</h1>
        <p>{tDashboard.welcome}, {session.user.displayName || session.user.email}.</p>
      </Card>
    </section>
  );
}
