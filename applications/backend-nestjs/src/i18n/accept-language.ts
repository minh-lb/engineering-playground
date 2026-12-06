import { defaultLocale } from './locale.js';
import type { Locale } from './locale.js';

interface Preference {
  locale: Locale | '*';
  quality: number;
  order: number;
}

export function acceptLanguage(header?: string): Locale {
  const preferences: Preference[] = [];
  for (const [order, range] of (header ?? '').split(',').entries()) {
    const match =
      /^\s*(vi(?:-[a-z0-9]{1,8})*|en(?:-[a-z0-9]{1,8})*|\*)\s*(?:;\s*q\s*=\s*(0(?:\.\d{0,3})?|1(?:\.0{0,3})?|\.\d{1,3}))?\s*$/i.exec(
        range,
      );
    if (!match) continue;
    const locale = match[1].toLowerCase().split('-')[0] as Preference['locale'];
    preferences.push({ locale, quality: Number(match[2] ?? 1), order });
  }
  const candidate = (locale: Locale) =>
    preferences.find((p) => p.locale === locale) ??
    preferences.find((p) => p.locale === '*');
  const vi = candidate('vi');
  const en = candidate('en');
  if (
    en &&
    en.quality > 0 &&
    (!vi ||
      en.quality > vi.quality ||
      (en.quality === vi.quality && en.order < vi.order))
  )
    return 'en';
  return defaultLocale;
}
