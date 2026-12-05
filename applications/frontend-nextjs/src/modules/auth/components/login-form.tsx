"use client";

import { Alert, Button, Divider, Flex, Form, Input } from "antd";
import { useRef, useState, useSyncExternalStore } from "react";

import { signIn, type Credentials } from "../services/auth-client";
import { authRoutes } from "../utils/auth-routes";

const loginErrors: Record<number, string> = {
  400: "Email hoặc mật khẩu không đúng định dạng.",
  401: "Email hoặc mật khẩu không đúng.",
  403: "Không thể gửi yêu cầu. Hãy mở lại trang đăng nhập rồi thử lại.",
  429: "Bạn đã thử quá nhiều lần. Vui lòng đợi rồi thử lại.",
};
const unavailable = "Dịch vụ đăng nhập tạm thời không khả dụng. Vui lòng thử lại.";
const subscribeToHydration = () => () => undefined;
const clientReady = () => true;
const serverReady = () => false;

export function LoginForm() {
  const [error, setError] = useState("");
  const [pending, setPending] = useState(false);
  const submitting = useRef(false);
  // Controlled inputs would otherwise accept and lose typing before event handlers attach.
  const hydrated = useSyncExternalStore(subscribeToHydration, clientReady, serverReady);

  async function submit(credentials: Credentials) {
    if (!hydrated || submitting.current) return;
    submitting.current = true;
    setPending(true);
    setError("");
    try {
      const status = await signIn({ ...credentials, email: credentials.email.trim() });
      if (status === 200) {
        window.location.replace(authRoutes.dashboard);
        return;
      }
      setError((status && loginErrors[status]) || unavailable);
    } catch {
      setError(unavailable);
    }
    submitting.current = false;
    setPending(false);
  }

  return (
    <Flex vertical gap="small">
      {error && <Alert type="error" title={error} showIcon />}
      <Form<Credentials> layout="vertical" onFinish={submit} disabled={!hydrated || pending} scrollToFirstError={{ focus: true }}>
        <Form.Item
          name="email"
          label="Email"
          rules={[
            { required: true, message: "Nhập email của bạn." },
            { type: "email", message: "Nhập địa chỉ email hợp lệ.", transform: (value: string) => value?.trim() },
          ]}
        >
          <Input autoComplete="username" inputMode="email" maxLength={254} />
        </Form.Item>
        <Form.Item
          name="password"
          label="Mật khẩu"
          rules={[{ required: true, message: "Nhập mật khẩu của bạn." }]}
        >
          <Input.Password autoComplete="current-password" />
        </Form.Item>
        <Button type="primary" htmlType="submit" loading={pending} block>
          Đăng nhập
        </Button>
      </Form>
      <Divider plain style={{ marginBlock: 4 }}>hoặc</Divider>
      <Button href={authRoutes.ssoStart} disabled={pending} block>
        Đăng nhập bằng Keycloak
      </Button>
    </Flex>
  );
}
