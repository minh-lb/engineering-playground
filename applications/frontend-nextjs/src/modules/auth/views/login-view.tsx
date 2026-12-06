import { Card, Flex } from "antd";
import { Suspense } from "react";

import { messages } from "@/lib/i18n/messages";
import { readGuestLocale } from "@/lib/i18n/server";
import { LocaleProvider } from "@/providers/locale-provider";
import { LanguageSelector } from "../components/language-selector";
import { LoginForm } from "../components/login-form";
import { SsoFeedback } from "../components/sso-feedback";

export async function LoginView({ searchParams }: Pick<PageProps<"/login">, "searchParams">) {
  const locale = await readGuestLocale();
  const { login: tLogin } = messages[locale];

  return (
    <LocaleProvider locale={locale}>
      <main className="login-shell" lang={locale}>
        <Card className="login-panel" variant="outlined">
          <Flex vertical gap="middle">
            <div className="auth-heading">
              <p>Engineering Playground</p>
              <h1>{tLogin.login}</h1>
              <p>{tLogin.intro}</p>
            </div>
            <LanguageSelector locale={locale} />
            <Suspense>
              <SsoFeedback searchParams={searchParams} locale={locale} />
            </Suspense>
            <LoginForm locale={locale} />
          </Flex>
        </Card>
      </main>
    </LocaleProvider>
  );
}
