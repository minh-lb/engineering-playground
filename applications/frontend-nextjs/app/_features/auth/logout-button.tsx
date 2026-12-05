"use client";

import { Button } from "antd";
import { useState } from "react";
import { signOut } from "./auth-client";
import { authPaths } from "./paths";

export function LogoutButton() {
  const [pending, setPending] = useState(false);
  const [error, setError] = useState(false);

  async function logout() {
    setPending(true);
    setError(false);
    try {
      if (await signOut()) {
        window.location.replace(authPaths.loginPage);
        return;
      }
    } catch {
      // If revocation could not be confirmed, keep the page and allow retry.
    }
    setPending(false);
    setError(true);
  }

  return (
    <div className="flex flex-col items-start gap-2 sm:items-end">
      <Button onClick={logout} loading={pending}>Đăng xuất</Button>
      {error && <p role="alert" className="text-sm text-red-800">Không thể đăng xuất. Vui lòng thử lại.</p>}
    </div>
  );
}
