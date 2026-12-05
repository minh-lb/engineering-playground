import { Alert, Flex } from "antd";
import { redirect } from "next/navigation";
import type { ReactNode } from "react";

import { LogoutButton } from "../components/logout-button";
import { readSession } from "../services/session";
import { authRoutes } from "../utils/auth-routes";

export async function PrivateView({ children }: { children: ReactNode }) {
  const session = await readSession();
  if (session.kind === "unauthenticated") redirect(authRoutes.login);

  if (session.kind === "unavailable") {
    return (
      <main className="page-shell">
        <Alert
          type="error"
          showIcon
          title="Không thể kiểm tra phiên đăng nhập. Vui lòng tải lại trang để thử lại."
        />
      </main>
    );
  }

  return (
    <div className="page-shell">
      <header className="private-header">
        <Flex align="center" justify="space-between" wrap="wrap" gap="middle">
          <div className="private-identity">
            <strong>Engineering Playground</strong>
            <p>{session.user.email}</p>
          </div>
          <LogoutButton />
        </Flex>
      </header>
      {children}
    </div>
  );
}
