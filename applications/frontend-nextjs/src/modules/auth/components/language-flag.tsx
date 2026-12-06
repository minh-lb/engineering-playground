import type { Locale } from "@/lib/i18n/locale";

export function LanguageFlag({ locale }: { locale: Locale }) {
  return (
    <svg className="language-flag" viewBox="0 0 30 20" aria-hidden="true" focusable="false">
      {locale === "vi" ? (
        <>
          <rect width="30" height="20" fill="#da251d" />
          <path d="m15 4 1.41 4.35h4.58l-3.7 2.69 1.41 4.35L15 12.7l-3.7 2.69 1.41-4.35-3.7-2.69h4.58L15 4Z" fill="#ff0" />
        </>
      ) : (
        <>
          <rect width="30" height="20" fill="#012169" />
          <path d="m0 0 30 20m0-20L0 20" stroke="#fff" strokeWidth="4" />
          <path d="m0 0 30 20m0-20L0 20" stroke="#c8102e" strokeWidth="1.2" />
          <path d="M15 0v20M0 10h30" stroke="#fff" strokeWidth="6" />
          <path d="M15 0v20M0 10h30" stroke="#c8102e" strokeWidth="3.5" />
        </>
      )}
    </svg>
  );
}
