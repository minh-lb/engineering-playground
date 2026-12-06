"use client";

import { useMutation } from "@tanstack/react-query";
import { Alert, Button, Divider, Flex, Form, Input } from "antd";
import { useRef } from "react";

import type { Locale } from "@/lib/i18n/locale";
import { messages } from "@/lib/i18n/messages";
import { useHydrated } from "../hooks/use-hydrated";
import { signIn, type Credentials } from "../services/sign-in";
import { authRoutes } from "../utils/auth-routes";

export function LoginForm({ locale }: { locale: Locale }) {
  const { common: tCommon, login: tLogin } = messages[locale];
  const submitting = useRef(false);
  const input = useRef<Credentials | null>(null);
  // Disable SSR controls until React is attached, to avoid losing early typing.
  const hydrated = useHydrated();
  const login = useMutation({
    // Keep credentials out of React Query's mutation cache. Submit now or report failure.
    networkMode: "always",
    retry: false,
    mutationFn: () => {
      const body = input.current;
      input.current = null;
      if (!body) throw new Error("Missing credentials");
      return signIn(body, locale);
    },
    onSuccess: (result) => {
      if (result.status === 200 && !result.preview) window.location.replace(authRoutes.dashboard);
    },
    onSettled: (result) => {
      if (result?.status !== 200 || result.preview) submitting.current = false;
    },
  });
  const loginErrors: Record<number, string> = {
    400: tLogin.loginMalformed,
    401: tLogin.loginInvalid,
    403: tLogin.requestRejected,
    429: tLogin.tooManyAttempts,
  };
  const error =
    login.isError ? tLogin.loginUnavailable :
    login.data && login.data.status !== 200 ? loginErrors[login.data.status ?? 0] ?? tLogin.loginUnavailable :
    null;
  const jumpInProgress = login.data?.status === 200 && !login.data.preview;
  const pending = login.isPending || jumpInProgress;

  return (
    <Flex vertical gap="small">
      {error && <Alert type="error" title={error} showIcon />}
      {login.data?.status === 200 && login.data.preview && <Alert type="success" title={tLogin.mockSuccess} showIcon />}
      <Form<Credentials>
        layout="vertical"
        onFinish={(credentials) => {
          if (!hydrated || submitting.current) return;
          submitting.current = true;
          input.current = { ...credentials, email: credentials.email.trim() };
          login.mutate();
        }}
        disabled={!hydrated || pending}
        scrollToFirstError={{ focus: true }}
      >
        <Form.Item
          name="email"
          label={tCommon.email}
          rules={[
            { required: true, whitespace: true, message: tLogin.emailRequired },
            { type: "email", message: tLogin.emailInvalid, transform: (value: string) => value?.trim() },
          ]}
        >
          <Input autoComplete="username" inputMode="email" maxLength={254} />
        </Form.Item>
        <Form.Item
          name="password"
          label={tLogin.password}
          rules={[
            { required: true, message: tLogin.passwordRequired },
            {
              validator: async (_, value: string | undefined) => {
                if (value && new TextEncoder().encode(value).length > 128) {
                  throw new Error(tLogin.passwordTooLong);
                }
              },
            },
          ]}
        >
          <Input.Password autoComplete="current-password" />
        </Form.Item>
        <Button type="primary" htmlType="submit" aria-label={tLogin.login} loading={pending} block>
          {tLogin.login}
        </Button>
      </Form>
      <Divider plain style={{ marginBlock: 4 }}>{tLogin.or}</Divider>
      <Button href={authRoutes.ssoStart} disabled={pending} block>{tLogin.keycloak}</Button>
    </Flex>
  );
}
