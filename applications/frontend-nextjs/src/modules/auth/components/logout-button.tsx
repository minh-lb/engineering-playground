"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Alert, Button, Flex } from "antd";

import type { Locale } from "@/lib/i18n/locale";
import { messages } from "@/lib/i18n/messages";
import { useHydrated } from "../hooks/use-hydrated";
import { signOut } from "../services/auth-client";
import { authRoutes } from "../utils/auth-routes";

export function LogoutButton({ locale }: { locale: Locale }) {
  const { common: tCommon } = messages[locale];
  const hydrated = useHydrated();
  const queryClient = useQueryClient();
  const logout = useMutation({
    networkMode: "always",
    retry: false,
    mutationFn: () => signOut(locale),
    onSuccess: () => {
      queryClient.clear();
      window.location.replace(authRoutes.login);
    },
  });

  return (
    <Flex vertical align="flex-start" gap="small">
      <Button onClick={() => logout.mutate()} loading={logout.isPending} disabled={!hydrated}>
        {tCommon.logout}
      </Button>
      {logout.isError && <Alert type="error" title={tCommon.logoutError} showIcon />}
    </Flex>
  );
}
