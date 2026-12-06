import { Catch } from '@nestjs/common';
import type { ArgumentsHost, ExceptionFilter } from '@nestjs/common';
import type { Response } from 'express';

export class SsoRedirectError extends Error {
  constructor(cause: unknown) {
    super('SSO flow failed', { cause });
  }
}

// Redirect after the global audit interceptor has observed the failed operation.
@Catch(SsoRedirectError)
export class SsoRedirectFilter implements ExceptionFilter {
  catch(_error: SsoRedirectError, host: ArgumentsHost): void {
    host
      .switchToHttp()
      .getResponse<Response>()
      .set('Cache-Control', 'no-store')
      .set('Referrer-Policy', 'no-referrer')
      .redirect(302, '/login?error=sso');
  }
}
