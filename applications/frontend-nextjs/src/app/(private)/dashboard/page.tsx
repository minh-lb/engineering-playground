import { Card } from "antd";
import { redirect } from "next/navigation";

import { authRoutes } from "@/modules/auth";
import { readSession } from "@/modules/auth/server";

// A private page must wait for its per-request session check.
export const instant = false;

export const metadata = { title: "Bảng điều khiển | Engineering Playground" };

export default async function DashboardPage() {
  // Verify again at the data consumer; App Router can reuse layouts on navigation.
  const session = await readSession();
  if (session.kind === "unauthenticated") redirect(authRoutes.login);
  if (session.kind !== "authenticated") return null;

  return (
    <main>
      <Card>
        <h1>Bảng điều khiển</h1>
        <p>Xin chào, {session.user.displayName || session.user.email}.</p>
      </Card>
    </main>
  );
}
