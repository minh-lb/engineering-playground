"use client";

import { useMutation } from "@tanstack/react-query";
import { Alert } from "antd";
import { useId } from "react";

import { rememberLocale } from "@/lib/i18n/browser";
import { isLocale, type Locale } from "@/lib/i18n/locale";
import { messages } from "@/lib/i18n/messages";
import { useHydrated } from "../hooks/use-hydrated";
import { saveLocale } from "../services/save-locale";
import { LanguageFlag } from "./language-flag";

export function LanguageSelector({ locale, signedIn }: { locale: Locale; signedIn?: boolean }) {
  const { common: tCommon } = messages[locale];
  const hydrated = useHydrated();
  const selectorId = useId();
  const change = useMutation({
    networkMode: "always",
    retry: false,
    mutationFn: async (nextLocale: Locale) => {
      if (signedIn) await saveLocale(nextLocale);
      return nextLocale;
    },
    onSuccess: (nextLocale) => {
      if (!signedIn) rememberLocale(nextLocale);
      window.location.reload();
    },
  });

  return (
    <div className="language-control">
      <div className={signedIn ? "language-field language-field--compact" : "language-field"}>
        <label htmlFor={selectorId}>{tCommon.language}</label>
        <span className="language-choice">
          <LanguageFlag locale={locale} />
          {signedIn && <span className="language-code" aria-hidden="true">{locale.toUpperCase()}</span>}
          <select
            id={selectorId}
            value={locale}
            disabled={!hydrated || change.isPending}
            onChange={(event) => {
              const next = event.target.value;
              if (isLocale(next) && next !== locale && !change.isPending) change.mutate(next);
            }}
          >
            <option value="vi" lang="vi">Tiếng Việt</option>
            <option value="en" lang="en">English</option>
          </select>
        </span>
      </div>
      {change.isError && <Alert type="error" title={tCommon.preferenceError} showIcon />}
    </div>
  );
}
