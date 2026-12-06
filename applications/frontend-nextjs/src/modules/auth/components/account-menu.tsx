"use client";

import { Button, Popover } from "antd";
import { useId, useRef, useState } from "react";

import type { Locale } from "@/lib/i18n/locale";
import { messages } from "@/lib/i18n/messages";

import { LogoutButton } from "./logout-button";

type AccountMenuProps = {
  locale: Locale;
  name: string;
  email: string;
};

export function AccountMenu({ locale, name, email }: AccountMenuProps) {
  const { common: tCommon } = messages[locale];
  const [open, setOpen] = useState(false);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const panelId = useId();
  const titleId = useId();

  return (
    <div
      className="account-menu"
      onKeyDown={(event) => {
        if (event.key === "Escape" && open) {
          event.stopPropagation();
          setOpen(false);
          triggerRef.current?.focus();
        }
      }}
    >
      <Popover
        open={open}
        onOpenChange={setOpen}
        trigger={["hover", "click"]}
        placement="bottomRight"
        mouseEnterDelay={0.08}
        mouseLeaveDelay={0.2}
        arrow={false}
        getPopupContainer={(trigger) => trigger.parentElement ?? document.body}
        content={(
          <section className="account-panel" id={panelId} aria-labelledby={titleId}>
            <p className="account-panel-label" id={titleId}>{tCommon.accountMenu}</p>
            {name && <strong>{name}</strong>}
            <p className="account-email">{email}</p>
            <div className="account-actions"><LogoutButton locale={locale} /></div>
          </section>
        )}
      >
        <Button
          ref={triggerRef}
          shape="circle"
          aria-label={tCommon.accountMenu}
          aria-expanded={open}
          aria-controls={open ? panelId : undefined}
          icon={(
            <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true" focusable="false">
              <circle cx="12" cy="8" r="3.5" />
              <path d="M5 21v-1.5a7 7 0 0 1 14 0V21" />
            </svg>
          )}
        />
      </Popover>
    </div>
  );
}
