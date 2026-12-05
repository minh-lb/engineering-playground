import { Card, Flex } from "antd";
import { Suspense } from "react";

import { LoginForm } from "../components/login-form";
import { SsoFeedback } from "../components/sso-feedback";

export function LoginView({ searchParams }: Pick<PageProps<"/login">, "searchParams">) {
  return (
    <main className="login-shell">
      <Card className="login-panel" variant="outlined">
        <Flex vertical gap="middle">
          <div className="auth-heading">
            <p>Engineering Playground</p>
            <h1>Đăng nhập</h1>
            <p>Đăng nhập để vào khu vực thực hành.</p>
          </div>
          <Suspense>
            <SsoFeedback searchParams={searchParams} />
          </Suspense>
          <LoginForm />
        </Flex>
      </Card>
    </main>
  );
}
