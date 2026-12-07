"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Button, Dropdown } from "antd";
import { useId, useRef, useState } from "react";

import type { Locale } from "@/lib/i18n/locale";
import { messages } from "@/lib/i18n/messages";

import { useHydrated } from "../hooks/use-hydrated";
import { signOut } from "../services/sign-out";
import { authRoutes } from "../utils/auth-routes";
import { announceLogout } from "../utils/session-lifecycle";

type AccountMenuProps = {
  locale: Locale;
  name: string;
  email: string;
};

export function AccountMenu({ locale, name, email }: AccountMenuProps) {
  const { common: tCommon } = messages[locale];
  const hydrated = useHydrated();
  const queryClient = useQueryClient();
  const [open, setOpen] = useState(false);
  const [keyboardOpen, setKeyboardOpen] = useState(false);
  const menuId = useId();
  const triggerRef = useRef<HTMLButtonElement>(null);
  const logout = useMutation({
    networkMode: "always",
    retry: false,
    mutationFn: () => signOut(locale),
    onSuccess: () => {
      announceLogout();
      queryClient.clear();
      window.location.replace(authRoutes.login);
    },
  });

  return (
    <div
      className="account-menu"
      onKeyDownCapture={(event) => {
        if (event.key !== "Escape" || !open) return;
        event.preventDefault();
        event.stopPropagation();
        setOpen(false);
        setKeyboardOpen(false);
        triggerRef.current?.focus();
      }}
    >
      <Dropdown
        open={open}
        autoFocus={keyboardOpen}
        onOpenChange={(next, { source }) => {
          // Keep the action and any error visible while the request runs.
          if (source !== "trigger") return;
          setOpen(next);
          if (!next) setKeyboardOpen(false);
        }}
        trigger={["hover", "click"]}
        placement="bottomRight"
        mouseEnterDelay={0.08}
        mouseLeaveDelay={0.2}
        getPopupContainer={(trigger) => trigger.parentElement ?? document.body}
        classNames={{ menu: "account-dropdown-items" }}
        menu={{
          id: menuId,
          "aria-label": tCommon.accountMenu,
          selectable: false,
          items: [{
            key: "logout",
            label: tCommon.logout,
            disabled: !hydrated || logout.isPending || logout.isSuccess,
            icon: (
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">
                <path d="M11 20H5a1 1 0 0 1-1-1V5a1 1 0 0 1 1-1h6m5 4 4 4-4 4m-7-4h11" />
              </svg>
            ),
          }],
          onClick: ({ key }) => {
            if (key === "logout" && !logout.isPending && !logout.isSuccess) logout.mutate();
          },
        }}
        popupRender={(items) => (
          <div className="account-panel">
            <div className="account-summary">
              <p className="account-panel-label">{tCommon.accountMenu}</p>
              {name && <strong>{name}</strong>}
              <p className="account-email">{email}</p>
            </div>
            {items}
            {logout.isError && <p className="account-error" role="alert">{tCommon.logoutError}</p>}
          </div>
        )}
      >
        <Button
          ref={triggerRef}
          shape="circle"
          aria-label={tCommon.accountMenu}
          aria-haspopup="menu"
          aria-expanded={open}
          aria-controls={open ? menuId : undefined}
          onKeyDown={(event) => {
            if (["Enter", " ", "ArrowDown"].includes(event.key)) {
              event.preventDefault();
              setKeyboardOpen(true);
              setOpen(true);
            }
          }}
          icon={(
            <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true" focusable="false">
              <circle cx="12" cy="8" r="3.5" />
              <path d="M5 21v-1.5a7 7 0 0 1 14 0V21" />
            </svg>
          )}
        />
      </Dropdown>
    </div>
  );
}
