import { Controller, Get, Headers, Res } from '@nestjs/common';
import type { Response } from 'express';
import { acceptLanguage } from './i18n/accept-language.js';

const greetings = { vi: 'Xin chào!', en: 'Hello World!' };

@Controller()
export class AppController {
  @Get()
  getHello(
    @Headers('accept-language') header: string | undefined,
    @Res({ passthrough: true }) response: Response,
  ): string {
    const locale = acceptLanguage(header);
    response.set('Content-Language', locale).vary('Accept-Language');
    return greetings[locale];
  }
}
