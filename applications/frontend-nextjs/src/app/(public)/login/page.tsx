import { LoginView } from "@/modules/auth";

export const metadata = { title: "Đăng nhập | Engineering Playground" };

export default function LoginPage({ searchParams }: PageProps<"/login">) {
  return <LoginView searchParams={searchParams} />;
}
