import { AuditWriterModule } from '../audit/audit-writer.module.js';
import { Module } from '@nestjs/common';
import { APP_FILTER } from '@nestjs/core';
import { SsoRedirectFilter } from './filters/sso-redirect.filter.js';
import { AuthErrorFilter } from './filters/auth-error.filter.js';
import { DatabaseModule } from '../database/database.module.js';
import { AuthController } from './controllers/auth.controller.js';
import {
  OIDC_ATTEMPT_REPOSITORY,
  SESSION_REPOSITORY,
  USER_REPOSITORY,
} from './repositories/auth-repositories.js';
import { TypeOrmOidcAttemptRepository } from './repositories/typeorm-oidc-attempt.repository.js';
import { TypeOrmSessionRepository } from './repositories/typeorm-session.repository.js';
import { TypeOrmUserRepository } from './repositories/typeorm-user.repository.js';
import { AuthOidcService } from './services/auth-oidc.service.js';
import { AuthRateLimiter } from './services/auth-rate-limiter.js';
import { AuthSessionService } from './services/auth-session.service.js';
import { AuthUserService } from './services/auth-user.service.js';

@Module({
  imports: [AuditWriterModule, DatabaseModule],
  controllers: [AuthController],
  exports: [AuthSessionService],
  providers: [
    { provide: APP_FILTER, useClass: AuthErrorFilter },
    { provide: APP_FILTER, useClass: SsoRedirectFilter },
    AuthOidcService,
    AuthRateLimiter,
    AuthSessionService,
    AuthUserService,
    { provide: USER_REPOSITORY, useClass: TypeOrmUserRepository },
    { provide: SESSION_REPOSITORY, useClass: TypeOrmSessionRepository },
    {
      provide: OIDC_ATTEMPT_REPOSITORY,
      useClass: TypeOrmOidcAttemptRepository,
    },
  ],
})
export class AuthModule {}
