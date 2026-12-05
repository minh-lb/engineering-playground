import { Alert } from "antd";

export async function SsoFeedback({ searchParams }: Pick<PageProps<"/login">, "searchParams">) {
  const { error } = await searchParams;
  if (error !== "sso") return null;

  return (
    <Alert
      type="error"
      showIcon
      title="Không thể đăng nhập bằng Keycloak. Vui lòng thử lại."
    />
  );
}
