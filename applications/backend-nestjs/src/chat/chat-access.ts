import { Catch, HttpException, Injectable } from '@nestjs/common';
import type {
  ArgumentsHost,
  CanActivate,
  ExceptionFilter,
  ExecutionContext,
} from '@nestjs/common';
import { parseCookie } from 'cookie';
import type { Request, Response } from 'express';
import {
  AuthSessionService,
  sessionCookie,
} from '../auth/services/auth-session.service.js';
import { requireOrigin } from '../auth/utils/auth-config.js';
import { AuthError } from '../auth/utils/auth-error.js';
import { acceptLanguage } from '../i18n/accept-language.js';
import { ChatError, chatErrors } from './chat-types.js';

export type ChatRequest = Request & {
  chatUserId: string;
  chatSessionToken: string;
};

@Injectable()
export class ChatAccess implements CanActivate {
  constructor(private readonly sessions: AuthSessionService) {}

  async canActivate(context: ExecutionContext) {
    const http = context.switchToHttp();
    const request = http.getRequest<ChatRequest>();
    const response = http.getResponse<Response>();
    response.set('Cache-Control', 'private, no-store');
    try {
      if (!['GET', 'HEAD', 'OPTIONS'].includes(request.method))
        requireOrigin(request.headers.origin);
      const token = parseCookie(request.headers.cookie ?? '')[sessionCookie];
      const user = await this.sessions.current(token);
      request.chatUserId = user.id;
      // AuthSessionService.current rejects undefined or invalid cookies.
      request.chatSessionToken = token ?? '';
      return true;
    } catch (error) {
      if (
        error instanceof AuthError &&
        (error.code === 'INVALID_ORIGIN' || error.code === 'UNAUTHENTICATED')
      )
        throw new ChatError(error.code);
      throw new ChatError('CHAT_UNAVAILABLE');
    }
  }
}

@Catch()
export class ChatErrorFilter implements ExceptionFilter {
  catch(error: unknown, host: ArgumentsHost) {
    const http = host.switchToHttp();
    const locale = acceptLanguage(
      http.getRequest<Request>().headers['accept-language'],
    );
    const code =
      error instanceof ChatError
        ? error.code
        : error instanceof HttpException && error.getStatus() === 400
          ? 'CHAT_INVALID_INPUT'
          : 'CHAT_UNAVAILABLE';
    const [statusCode, vi, en] = chatErrors[code];
    http
      .getResponse<Response>()
      .set('Content-Language', locale)
      .set('Cache-Control', 'private, no-store')
      .vary('Accept-Language')
      .status(statusCode)
      .json({ statusCode, code, message: locale === 'vi' ? vi : en });
  }
}

@Injectable()
export class ChatRateLimit {
  private readonly windows = new Map<
    string,
    { until: number; count: number }
  >();
  private sweepAfter = 0;

  consume(user: string, bucket: 'send' | 'manage' | 'token', now = Date.now()) {
    if (this.sweepAfter <= now) {
      for (const [key, value] of this.windows) {
        if (value.until <= now) this.windows.delete(key);
      }
      this.sweepAfter = now + 60_000;
    }
    const key = `${user}:${bucket}`;
    const window = this.windows.get(key);
    const limit = bucket === 'send' ? 60 : bucket === 'manage' ? 30 : 30;
    if (window && window.until > now) {
      if (window.count >= limit) throw new ChatError('CHAT_RATE_LIMITED');
      window.count++;
      return;
    }
    if (!window && this.windows.size >= 10_000)
      throw new ChatError('CHAT_RATE_LIMITED');
    this.windows.set(key, { until: now + 60_000, count: 1 });
  }
}
