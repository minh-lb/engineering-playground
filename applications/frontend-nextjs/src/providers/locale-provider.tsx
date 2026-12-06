"use client";

import { App, ConfigProvider } from "antd";
import enUS from "antd/locale/en_US";
import viVN from "antd/locale/vi_VN";
import { createContext, useContext, useEffect, type ReactNode } from "react";

import type { Locale } from "@/lib/i18n/locale";

const LocaleContext = createContext<Locale>("vi");

export function useLocale() {
  return useContext(LocaleContext);
}

export function LocaleProvider({ locale, children }: { locale: Locale; children: ReactNode }) {
  useEffect(() => {
    document.documentElement.lang = locale;
  }, [locale]);

  return (
    <LocaleContext.Provider value={locale}>
      <ConfigProvider locale={locale === "vi" ? viVN : enUS}>
        <App component={false}>{children}</App>
      </ConfigProvider>
    </LocaleContext.Provider>
  );
}
