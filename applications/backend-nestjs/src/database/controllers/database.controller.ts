import {
  Controller,
  Get,
  Headers,
  Res,
  ServiceUnavailableException,
} from '@nestjs/common';
import type { Response } from 'express';
import { acceptLanguage } from '../../i18n/accept-language.js';
import type { Locale } from '../../i18n/locale.js';
import { DatabaseService } from '../services/database.service.js';

const messages = {
  vi: 'Cơ sở dữ liệu tạm thời không khả dụng.',
  en: 'Database unavailable',
} satisfies Record<Locale, string>;

@Controller('health')
export class DatabaseController {
  constructor(private readonly database: DatabaseService) {}

  @Get('db')
  async check(
    @Headers('accept-language') header: string | undefined,
    @Res({ passthrough: true }) response: Response,
  ): Promise<{ status: 'ok' }> {
    const locale = acceptLanguage(header);
    response.set('Content-Language', locale).vary('Accept-Language');
    try {
      await this.database.checkConnection();
      return { status: 'ok' };
    } catch {
      throw new ServiceUnavailableException({
        statusCode: 503,
        code: 'DATABASE_UNAVAILABLE',
        message: messages[locale],
        error: 'Service Unavailable',
      });
    }
  }
}
