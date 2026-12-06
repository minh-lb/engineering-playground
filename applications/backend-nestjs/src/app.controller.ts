import { Controller, Get, Headers, Res } from '@nestjs/common';
import type { Response } from 'express';
import { AppService } from './app.service.js';
import { acceptLanguage } from './i18n/accept-language.js';

@Controller()
export class AppController {
  constructor(private readonly appService: AppService) {}

  @Get()
  getHello(
    @Headers('accept-language') header: string | undefined,
    @Res({ passthrough: true }) response: Response,
  ): string {
    const locale = acceptLanguage(header);
    response.set('Content-Language', locale).vary('Accept-Language');
    return this.appService.getHello(locale);
  }
}
