import { Alert } from "antd";

import type { Locale } from "@/lib/i18n/locale";
import { messages } from "@/lib/i18n/messages";

export function SessionUnavailableAlert({ locale }: { locale: Locale }) {
  return <Alert type="error" showIcon title={messages[locale].common.sessionUnavailable} />;
}
