import { redirect } from "next/navigation";
import { authPaths } from "@/app/_features/auth/paths";
import { readSession } from "@/app/_features/auth/server-session";

export const metadata = { title: "Bảng điều khiển | Engineering Playground" };

export default async function DashboardPage() {
  // Enforce authentication at the data consumer too; App Router can reuse layouts on navigation.
  const session = await readSession();
  if (session.kind === "unauthenticated") redirect(authPaths.loginPage);
  if (session.kind !== "authenticated") return null;

  return (
    <main className="rounded-xl border border-slate-200 bg-white p-6">
      <h1 className="mb-2 text-2xl font-semibold">Bảng điều khiển</h1>
      <p>Xin chào, {session.user.displayName || session.user.email}.</p>
    </main>
  );
}
