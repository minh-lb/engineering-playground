import { Catch, HttpException } from '@nestjs/common';
import type { ArgumentsHost } from '@nestjs/common';
import { BaseExceptionFilter, HttpAdapterHost } from '@nestjs/core';
import type { Request, Response } from 'express';
import { AuthError, authErrors } from '../utils/auth-error.js';
import { isLocale } from '../../i18n/locale.js';
import { acceptLanguage } from '../../i18n/accept-language.js';

@Catch(HttpException)
export class AuthErrorFilter extends BaseExceptionFilter<HttpException> {
  constructor(adapter: HttpAdapterHost) {
    super(adapter.httpAdapter);
  }

  override catch(exception: HttpException, host: ArgumentsHost): void {
    const context = host.switchToHttp();
    const request = context.getRequest<Request>();
    const path = request.path;
    if (path !== '/api/auth' && !path.startsWith('/api/auth/')) {
      super.catch(exception, host);
      return;
    }
    // Body parser exceptions are raised before a controller can set a locale.
    const code =
      exception instanceof AuthError
        ? exception.code
        : exception.getStatus() === 400
          ? 'INVALID_REQUEST'
          : undefined;
    if (!code) {
      super.catch(exception, host);
      return;
    }
    const response = context.getResponse<Response>();
    const language = response.getHeader('Content-Language');
    const locale = isLocale(language)
      ? language
      : acceptLanguage(request.headers['accept-language']);
    const error = authErrors[code];
    response
      .set('Content-Language', locale)
      .set('Cache-Control', 'no-store')
      .vary('Accept-Language')
      .status(error.status)
      .json({ statusCode: error.status, code, message: error[locale] });
  }
}
