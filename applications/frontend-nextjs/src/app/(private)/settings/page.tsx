import { Card, Descriptions } from "antd";
import { redirect } from "next/navigation";

import { messages } from "@/lib/i18n/messages";
import { readGuestLocale } from "@/lib/i18n/server";
import { authRoutes } from "@/modules/auth";
import { readSession } from "@/modules/auth/server";

export const instant = false;

export async function generateMetadata() {
  const session = await readSession();
  const locale = session.kind === "authenticated" ? session.user.preferredLocale : await readGuestLocale();
  return { title: `${messages[locale].settings.settingsTitle} | Engineering Playground` };
}

export default async function SettingsPage() {
  const session = await readSession();
  if (session.kind === "unauthenticated") redirect(authRoutes.login);
  if (session.kind !== "authenticated") return null;

  const { email, preferredLocale } = session.user;
  const { common: tCommon, settings: tSettings } = messages[preferredLocale];
  return (
    <section aria-labelledby="settings-title">
      <Card>
        <h1 id="settings-title">{tSettings.settingsTitle}</h1>
        <Descriptions column={1} items={[
          { key: "email", label: tCommon.email, children: email },
          { key: "language", label: tCommon.language, children: preferredLocale === "vi" ? "Tiếng Việt" : "English" },
        ]} />
        <p>{tSettings.settingsLanguageHelp}</p>
      </Card>
    </section>
  );
}
