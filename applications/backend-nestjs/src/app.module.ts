import { Module } from '@nestjs/common';
import { AppController } from './app.controller.js';
import { DatabaseModule } from './database/database.module.js';
import { AuthModule } from './auth/auth.module.js';
import { CatalogModule } from './catalog/catalog.module.js';
import { ChatModule } from './chat/chat.module.js';
import { AuditModule } from './audit/audit.module.js';

@Module({
  imports: [DatabaseModule, AuthModule, CatalogModule, AuditModule, ChatModule],
  controllers: [AppController],
})
export class AppModule {}
