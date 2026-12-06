"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Alert, Button, Flex, Tooltip } from "antd";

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
      <Tooltip title={tCommon.logout}>
        <Button
          aria-label={tCommon.logout}
          onClick={() => logout.mutate()}
          loading={logout.isPending}
          disabled={!hydrated}
          icon={(
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">
              <path d="M11 20H5a1 1 0 0 1-1-1V5a1 1 0 0 1 1-1h6m5 4 4 4-4 4m-7-4h11" />
            </svg>
          )}
        />
      </Tooltip>
      {logout.isError && <Alert type="error" title={tCommon.logoutError} showIcon />}
    </Flex>
  );
}
