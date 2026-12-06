import {
  Controller,
  Get,
  Header,
  HttpException,
  Param,
  Query,
  Req,
  Res,
} from '@nestjs/common';
import { parseCookie } from 'cookie';
import type { Request, Response } from 'express';
import {
  AuthSessionService,
  sessionCookie,
} from '../auth/services/auth-session.service.js';
import { AuthError } from '../auth/utils/auth-error.js';
import { acceptLanguage } from '../i18n/accept-language.js';
import { InvalidAuditQuery, parseAuditQuery } from './audit-query.js';
import { AuditReader } from './audit-reader.js';
import { normalizeUuid } from '../common/uuid.js';

const errors = {
  INVALID_QUERY: [
    400,
    'Bộ lọc nhật ký không hợp lệ.',
    'Invalid audit log filters.',
  ],
  UNAUTHENTICATED: [401, 'Vui lòng đăng nhập lại.', 'Please sign in again.'],
  FORBIDDEN: [
    403,
    'Bạn không có quyền xem nhật ký.',
    'You do not have access to audit logs.',
  ],
  LOG_NOT_FOUND: [404, 'Không tìm thấy nhật ký.', 'Audit log not found.'],
  AUDIT_UNAVAILABLE: [
    503,
    'Không thể tải nhật ký lúc này.',
    'Audit logs are unavailable.',
  ],
} as const;
type ErrorCode = keyof typeof errors;

@Controller('api/audit-logs')
export class AuditController {
  constructor(
    private readonly sessions: AuthSessionService,
    private readonly reader: AuditReader,
  ) {}

  @Get()
  @Header('Cache-Control', 'private, no-store')
  list(
    @Req() request: Request,
    @Res({ passthrough: true }) response: Response,
    @Query() query: Record<string, unknown>,
  ) {
    return this.read(request, response, () =>
      this.reader.list(parseAuditQuery(query)),
    );
  }

  @Get(':id')
  @Header('Cache-Control', 'private, no-store')
  detail(
    @Req() request: Request,
    @Res({ passthrough: true }) response: Response,
    @Param('id') raw: string,
  ) {
    return this.read(request, response, async (fail) => {
      const id = normalizeUuid(raw);
      if (!id) return fail('INVALID_QUERY');
      return (await this.reader.detail(id)) ?? fail('LOG_NOT_FOUND');
    });
  }

  private async read<T>(
    request: Request,
    response: Response,
    operation: (fail: (code: ErrorCode) => never) => Promise<T>,
  ): Promise<T> {
    let locale = acceptLanguage(request.headers['accept-language']);
    const fail = (code: ErrorCode): never => {
      const [statusCode, vi, en] = errors[code];
      throw new HttpException(
        { statusCode, code, message: locale === 'vi' ? vi : en },
        statusCode,
      );
    };
    response.set('Cache-Control', 'private, no-store').vary('Accept-Language');
    response.set('Content-Language', locale);
    try {
      const user = await this.sessions.current(
        parseCookie(request.headers.cookie ?? '')[sessionCookie],
      );
      locale = user.preferredLocale;
      response.set('Content-Language', locale);
      if (!user.canViewAuditLogs) return fail('FORBIDDEN');
      return await operation(fail);
    } catch (error) {
      if (error instanceof AuthError) return fail('UNAUTHENTICATED');
      if (error instanceof InvalidAuditQuery) return fail('INVALID_QUERY');
      if (
        error instanceof HttpException &&
        [400, 403, 404].includes(error.getStatus())
      )
        throw error;
      return fail('AUDIT_UNAVAILABLE');
    }
  }
}
