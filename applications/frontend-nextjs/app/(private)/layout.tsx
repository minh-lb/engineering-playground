import { redirect } from "next/navigation";
import { Suspense, type ReactNode } from "react";
import { LogoutButton } from "@/app/_features/auth/logout-button";
import { authPaths } from "@/app/_features/auth/paths";
import { readSession } from "@/app/_features/auth/server-session";

async function PrivateContent({ children }: { children: ReactNode }) {
  const session = await readSession();
  if (session.kind === "unauthenticated") redirect(authPaths.loginPage);

  if (session.kind === "unavailable") {
    return (
      <main className="page-shell">
        <p role="alert">Không thể kiểm tra phiên đăng nhập. Vui lòng tải lại trang để thử lại.</p>
      </main>
    );
  }

  return (
    <div className="page-shell">
      <header className="mb-7 flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 pb-4">
        <div>
          <p className="font-semibold">Engineering Playground</p>
          <p className="mt-1 text-sm text-slate-600">{session.user.email}</p>
        </div>
        <LogoutButton />
      </header>
      {children}
    </div>
  );
}

export default function PrivateLayout({ children }: { children: ReactNode }) {
  return (
    <Suspense fallback={<p role="status" className="page-shell">Đang kiểm tra phiên đăng nhập…</p>}>
      <PrivateContent>{children}</PrivateContent>
    </Suspense>
  );
}
