import { Alert } from "antd";

import type { Locale } from "@/lib/i18n/locale";
import { messages } from "@/lib/i18n/messages";

export async function SsoFeedback({
  searchParams,
  locale,
}: Pick<PageProps<"/login">, "searchParams"> & { locale: Locale }) {
  const { error } = await searchParams;
  if (error !== "sso") return null;
  return <Alert type="error" showIcon title={messages[locale].login.ssoError} />;
}
