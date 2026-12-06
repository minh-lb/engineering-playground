"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

import type { Locale } from "@/lib/i18n/locale";
import { messages } from "@/lib/i18n/messages";
import { authRoutes } from "../utils/auth-routes";

export function PrivateNavigation({ locale }: { locale: Locale }) {
  const active = usePathname();
  const { common: tCommon } = messages[locale];
  const routes = [
    { href: authRoutes.dashboard, label: tCommon.navOverview },
    { href: authRoutes.settings, label: tCommon.navSettings },
  ];

  return (
    <nav className="private-menu" aria-label={tCommon.privateNavigation}>
      {routes.map(({ href, label }) => (
        <Link href={href} key={href} aria-current={active === href ? "page" : undefined}>
          {label}
        </Link>
      ))}
    </nav>
  );
}
