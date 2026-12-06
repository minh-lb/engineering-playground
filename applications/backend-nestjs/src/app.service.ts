import { Injectable } from '@nestjs/common';
import { defaultLocale } from './i18n/locale.js';
import type { Locale } from './i18n/locale.js';

const greetings = { vi: 'Xin chào!', en: 'Hello World!' } satisfies Record<
  Locale,
  string
>;

@Injectable()
export class AppService {
  getHello(locale: Locale = defaultLocale): string {
    return greetings[locale];
  }
}
