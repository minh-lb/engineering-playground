"use client";

import { ConfigProvider } from "antd";
import enUS from "antd/locale/en_US";
import viVN from "antd/locale/vi_VN";
import { useEffect, type ReactNode } from "react";

import type { Locale } from "@/lib/i18n/locale";

export function LocaleProvider({ locale, children }: { locale: Locale; children: ReactNode }) {
  useEffect(() => {
    document.documentElement.lang = locale;
  }, [locale]);

  return <ConfigProvider locale={locale === "vi" ? viVN : enUS}>{children}</ConfigProvider>;
}
