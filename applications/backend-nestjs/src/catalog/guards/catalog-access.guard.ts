import { Injectable } from '@nestjs/common';
import type { CanActivate, ExecutionContext } from '@nestjs/common';
import { parseCookie } from 'cookie';
import type { Request, Response } from 'express';
import {
  AuthSessionService,
  sessionCookie,
} from '../../auth/services/auth-session.service.js';
import { requireOrigin } from '../../auth/utils/auth-config.js';
import { AuthError } from '../../auth/utils/auth-error.js';
import { CatalogError } from '../utils/catalog-error.js';

@Injectable()
export class CatalogAccessGuard implements CanActivate {
  constructor(private readonly sessions: AuthSessionService) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<Request>();
    try {
      if (!['GET', 'HEAD', 'OPTIONS'].includes(request.method))
        requireOrigin(request.headers.origin);
      await this.sessions.current(
        parseCookie(request.headers.cookie ?? '')[sessionCookie],
      );
      context
        .switchToHttp()
        .getResponse<Response>()
        .set('Cache-Control', 'private, no-store');
      return true;
    } catch (error) {
      if (
        error instanceof AuthError &&
        (error.code === 'INVALID_ORIGIN' || error.code === 'UNAUTHENTICATED')
      ) {
        throw new CatalogError(error.code);
      }
      throw new CatalogError('DATABASE_UNAVAILABLE');
    }
  }
}
