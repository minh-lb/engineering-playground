import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module.js';
import { DatabaseModule } from '../database/database.module.js';
import { ChatAccess, ChatErrorFilter, ChatRateLimit } from './chat-access.js';
import { ChatOutbox } from './chat-outbox.service.js';
import { ChatController } from './chat.controller.js';
import { ChatService } from './chat.service.js';
import { ChatRealtime } from './realtime-provider.js';
import { ChatRealtimeSessionController } from './realtime-session.controller.js';

@Module({
  imports: [DatabaseModule, AuthModule],
  controllers: [ChatController, ChatRealtimeSessionController],
  providers: [
    ChatService,
    ChatAccess,
    ChatErrorFilter,
    ChatRateLimit,
    ChatRealtime,
    ChatOutbox,
  ],
})
export class ChatModule {}
