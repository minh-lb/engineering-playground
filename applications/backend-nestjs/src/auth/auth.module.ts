import { Module } from '@nestjs/common';
import { DatabaseModule } from '../database/database.module.js';
import { AuthController } from './auth.controller.js';
import { AuthOidcService } from './auth-oidc.service.js';
import { AuthRateLimiter } from './auth-rate-limiter.js';
import { AuthSessionService } from './auth-session.service.js';
import { AuthUserService } from './auth-user.service.js';

@Module({
  imports: [DatabaseModule],
  controllers: [AuthController],
  providers: [
    AuthOidcService,
    AuthRateLimiter,
    AuthSessionService,
    AuthUserService,
  ],
})
export class AuthModule {}
