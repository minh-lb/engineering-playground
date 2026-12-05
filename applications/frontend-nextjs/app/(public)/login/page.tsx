import { Suspense } from "react";
import { LoginForm } from "@/app/_features/auth/login-form";

export const metadata = { title: "Đăng nhập | Engineering Playground" };

async function SsoFeedback({ searchParams }: Pick<PageProps<"/login">, "searchParams">) {
  const { error } = await searchParams;
  if (error !== "sso") return null;

  return (
    <p role="alert" className="mb-4 rounded-md border border-red-200 bg-red-50 p-3 text-sm text-red-800">
      Không thể đăng nhập bằng Keycloak. Vui lòng thử lại.
    </p>
  );
}

export default function LoginPage({ searchParams }: PageProps<"/login">) {
  return (
    <main className="login-shell">
      <LoginForm>
        <Suspense>
          <SsoFeedback searchParams={searchParams} />
        </Suspense>
      </LoginForm>
    </main>
  );
}
