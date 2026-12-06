import {
  Body,
  Controller,
  Get,
  Header,
  HttpCode,
  Post,
  Patch,
  Req,
  Res,
} from '@nestjs/common';
import { parseCookie } from 'cookie';
import type { Request, Response } from 'express';
import { AuditWriter } from '../../audit/audit-writer.js';
import { DatabaseService } from '../../database/services/database.service.js';
import { publicUser } from '../dtos/auth.dto.js';
import type { AuthSessionResponse } from '../dtos/auth.dto.js';
import type { Locale } from '../../i18n/locale.js';
import { AuthError } from '../utils/auth-error.js';
import { acceptLanguage } from '../../i18n/accept-language.js';
import {
  appOrigin,
  credentials,
  requestedLocale,
  requireOrigin,
} from '../utils/auth-config.js';
import {
  AuthOidcService,
  oidcBrowserCookie,
  oidcMaxAge,
} from '../services/auth-oidc.service.js';
import { AuthRateLimiter } from '../services/auth-rate-limiter.js';
import {
  AuthSessionService,
  sessionCookie,
  sessionMaxAge,
} from '../services/auth-session.service.js';
import { AuthUserService } from '../services/auth-user.service.js';

const oidcPath = '/api/auth/sso';

function readCookie(request: Request, name: string): string | undefined {
  return parseCookie(request.headers.cookie ?? '')[name];
}

function cookieOptions(path = '/') {
  return {
    httpOnly: true,
    secure: appOrigin().startsWith('https:'),
    sameSite: 'lax' as const,
    path,
  };
}

function setLanguage(response: Response, locale: Locale): void {
  response.set('Content-Language', locale).vary('Accept-Language');
}

@Controller('api/auth')
export class AuthController {
  constructor(
    private readonly users: AuthUserService,
    private readonly sessions: AuthSessionService,
    private readonly oidc: AuthOidcService,
    private readonly limiter: AuthRateLimiter,
    private readonly audit: AuditWriter,
    private readonly database: DatabaseService,
  ) {}

  @Post('login')
  @HttpCode(200)
  @Header('Cache-Control', 'no-store')
  async login(
    @Body() body: unknown,
    @Req() request: Request,
    @Res({ passthrough: true }) response: Response,
  ): Promise<AuthSessionResponse> {
    requireOrigin(request.headers.origin);
    this.limiter.check(['audit:password:admission', 180]);
    return this.audit.attempt(
      request,
      response,
      {
        action: 'LOGIN',
        module: 'AUTH',
        resourceType: 'SESSION',
      },
      async () => {
        const { email, password } = credentials(body);
        this.limiter.check(
          ['password:global', 120],
          [`password:address:${request.ip ?? 'unknown'}`, 30],
          [`password:email:${email}`, 10],
        );
        const user = await this.available(() =>
          this.users.authenticate(email, password),
        );
        this.audit.identify(user.id);
        const token = await this.available(() =>
          this.sessions.issue(user.id, readCookie(request, sessionCookie)),
        );
        response.cookie(sessionCookie, token, {
          ...cookieOptions(),
          maxAge: sessionMaxAge,
        });
        setLanguage(response, user.preferredLocale);
        return { user: publicUser(user) };
      },
    );
  }

  @Get('session')
  @Header('Cache-Control', 'no-store')
  async session(
    @Req() request: Request,
    @Res({ passthrough: true }) response: Response,
  ): Promise<AuthSessionResponse> {
    const user = await this.available(() =>
      this.sessions.current(readCookie(request, sessionCookie)),
    );
    setLanguage(response, user.preferredLocale);
    return { user };
  }

  @Patch('preferences')
  @Header('Cache-Control', 'no-store')
  async preferences(
    @Body() body: unknown,
    @Req() request: Request,
    @Res({ passthrough: true }) response: Response,
  ): Promise<AuthSessionResponse> {
    requireOrigin(request.headers.origin);
    const user = await this.available(() =>
      this.sessions.current(readCookie(request, sessionCookie)),
    );
    setLanguage(response, user.preferredLocale);
    return this.audit.attempt(
      request,
      response,
      {
        action: 'UPDATE',
        module: 'AUTH',
        resourceType: 'USER',
      },
      async () => {
        this.audit.identify(user.id);
        const locale = requestedLocale(body);
        await this.available(() =>
          this.users.setPreferredLocale(user.id, locale),
        );
        setLanguage(response, locale);
        return { user: { ...user, preferredLocale: locale } };
      },
    );
  }

  @Post('logout')
  @HttpCode(204)
  @Header('Cache-Control', 'no-store')
  async logout(
    @Req() request: Request,
    @Res({ passthrough: true }) response: Response,
  ) {
    requireOrigin(request.headers.origin);
    await this.audit.attempt(
      request,
      response,
      {
        action: 'LOGOUT',
        module: 'AUTH',
        resourceType: 'SESSION',
      },
      async () => {
        await this.available(() =>
          this.sessions.revoke(readCookie(request, sessionCookie)),
        );
        response.clearCookie(sessionCookie, cookieOptions());
        setLanguage(
          response,
          acceptLanguage(request.headers['accept-language']),
        );
      },
    );
  }

  @Get('sso/start')
  @Header('Referrer-Policy', 'no-referrer')
  @Header('Cache-Control', 'no-store')
  async startSso(@Req() request: Request, @Res() response: Response) {
    try {
      this.limiter.check(
        ['sso:global', 120],
        [`sso:address:${request.ip ?? 'unknown'}`, 30],
      );
      const { url, browser } = await this.audit.attempt(
        request,
        response,
        {
          action: 'LOGIN',
          module: 'AUTH',
          resourceType: 'SESSION',
        },
        () => this.oidc.start(),
      );
      response.cookie(oidcBrowserCookie, browser, {
        ...cookieOptions(oidcPath),
        maxAge: oidcMaxAge,
      });
      response.redirect(302, url);
    } catch {
      response.redirect(302, '/login?error=sso');
    }
  }

  @Get('sso/callback')
  @Header('Referrer-Policy', 'no-referrer')
  @Header('Cache-Control', 'no-store')
  async finishSso(@Req() request: Request, @Res() response: Response) {
    try {
      this.limiter.check(['audit:sso-callback:admission', 180]);
      const token = await this.audit.attempt(
        request,
        response,
        {
          action: 'LOGIN',
          module: 'AUTH',
          resourceType: 'SESSION',
        },
        async () => {
          const identity = await this.oidc.finish(
            request.originalUrl,
            readCookie(request, oidcBrowserCookie),
          );
          return this.database.data.transaction(async (manager) => {
            const user = await this.users.forSso(
              identity.issuer,
              identity.subject,
              identity.email,
              identity.displayName,
              manager,
            );
            return this.sessions.issue(
              user.id,
              readCookie(request, sessionCookie),
              manager,
            );
          });
        },
      );
      response.clearCookie(oidcBrowserCookie, cookieOptions(oidcPath));
      response.cookie(sessionCookie, token, {
        ...cookieOptions(),
        maxAge: sessionMaxAge,
      });
      response.redirect(302, '/dashboard');
    } catch {
      response.redirect(302, '/login?error=sso');
    }
  }

  private async available<T>(run: () => Promise<T>): Promise<T> {
    try {
      return await run();
    } catch (error) {
      if (error instanceof AuthError) throw error;
      throw new AuthError('AUTH_UNAVAILABLE');
    }
  }
}
