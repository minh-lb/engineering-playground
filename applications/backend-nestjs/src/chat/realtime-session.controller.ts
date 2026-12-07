import {
  Body,
  Controller,
  Header,
  Headers,
  HttpCode,
  Post,
  ServiceUnavailableException,
  UnauthorizedException,
} from '@nestjs/common';
import { MoreThan } from 'typeorm';

import { sessions } from '../auth/entities/auth-entities.js';
import { DatabaseService } from '../database/services/database.service.js';
import { ChatRealtime } from './realtime-provider.js';

// Called only by the AppSync authorizer; not a browser API or an OpenAPI SDK route.
@Controller('api/chat/realtime/internal')
export class ChatRealtimeSessionController {
  constructor(
    private readonly realtime: ChatRealtime,
    private readonly database: DatabaseService,
  ) {}

  @Post('session')
  @Header('Cache-Control', 'no-store')
  @HttpCode(200)
  async session(
    @Headers('authorization') authorization: string | undefined,
    @Body() body: { token?: unknown } | null,
  ): Promise<{ userId: string }> {
    const verified = await this.realtime.introspect(authorization, body?.token);
    if (!verified) throw new UnauthorizedException();
    const { userId, sessionHash } = verified;
    let active: boolean;
    try {
      active = await this.database.data.getRepository(sessions).existsBy({
        userId,
        tokenHash: sessionHash,
        expiresAt: MoreThan(new Date()),
      });
    } catch {
      // Never forward or log storage exceptions containing query parameters.
      throw new ServiceUnavailableException();
    }
    if (!active) throw new UnauthorizedException();
    return { userId };
  }
}
