"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

import type { Locale } from "@/lib/i18n/locale";
import { messages } from "@/lib/i18n/messages";
import { authRoutes } from "../utils/auth-routes";

export function PrivateNavigation({ locale }: { locale: Locale }) {
  const active = usePathname();
  const t = messages[locale];
  const routes = [
    { href: authRoutes.dashboard, label: t.navOverview },
    { href: authRoutes.settings, label: t.navSettings },
  ];

  return (
    <nav className="private-menu" aria-label={t.privateNavigation}>
      {routes.map(({ href, label }) => (
        <Link href={href} key={href} aria-current={active === href ? "page" : undefined}>
          {label}
        </Link>
      ))}
    </nav>
  );
}
