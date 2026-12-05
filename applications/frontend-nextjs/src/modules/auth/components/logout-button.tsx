"use client";

import { Alert, Button, Flex } from "antd";
import { useState } from "react";

import { signOut } from "../services/auth-client";
import { authRoutes } from "../utils/auth-routes";

export function LogoutButton() {
  const [pending, setPending] = useState(false);
  const [error, setError] = useState(false);

  async function logout() {
    setPending(true);
    setError(false);
    try {
      if (await signOut()) {
        window.location.replace(authRoutes.login);
        return;
      }
    } catch {
      // If revocation could not be confirmed, keep the page and allow retry.
    }
    setPending(false);
    setError(true);
  }

  return (
    <Flex vertical align="flex-start" gap="small">
      <Button onClick={logout} loading={pending}>Đăng xuất</Button>
      {error && <Alert type="error" title="Không thể đăng xuất. Vui lòng thử lại." showIcon />}
    </Flex>
  );
}
