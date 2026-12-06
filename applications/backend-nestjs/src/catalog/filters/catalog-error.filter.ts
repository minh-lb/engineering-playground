import { Catch, HttpException } from '@nestjs/common';
import type { ArgumentsHost } from '@nestjs/common';
import { BaseExceptionFilter, HttpAdapterHost } from '@nestjs/core';
import type { Request, Response } from 'express';
import { acceptLanguage } from '../../i18n/accept-language.js';
import { CatalogError, catalogErrors } from '../utils/catalog-error.js';

@Catch(HttpException)
export class CatalogErrorFilter extends BaseExceptionFilter<HttpException> {
  constructor(adapter: HttpAdapterHost) {
    super(adapter.httpAdapter);
  }

  override catch(exception: HttpException, host: ArgumentsHost): void {
    const context = host.switchToHttp();
    const request = context.getRequest<Request>();
    const response = context.getResponse<Response>();
    const status = exception.getStatus();
    const code =
      exception instanceof CatalogError
        ? exception.code
        : status === 413
          ? 'IMAGE_TOO_LARGE'
          : status === 400
            ? request.is('multipart/form-data')
              ? 'INVALID_IMAGES'
              : 'INVALID_INPUT'
            : status === 503
              ? 'DATABASE_UNAVAILABLE'
              : undefined;
    if (!code) {
      super.catch(exception, host);
      return;
    }
    const locale = acceptLanguage(request.headers['accept-language']);
    const [, vi, en] = catalogErrors[code];
    response
      .set('Content-Language', locale)
      .set('Cache-Control', 'private, no-store')
      .vary('Accept-Language')
      .status(status)
      .json({ statusCode: status, code, message: locale === 'vi' ? vi : en });
  }
}
