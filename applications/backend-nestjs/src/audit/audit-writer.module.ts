import { Module } from '@nestjs/common';
import { APP_INTERCEPTOR } from '@nestjs/core';
import { DatabaseModule } from '../database/database.module.js';
import { AuditInterceptor } from './audit-interceptor.js';
import { AuditWriter } from './audit-writer.js';

@Module({
  imports: [DatabaseModule],
  providers: [
    AuditWriter,
    { provide: APP_INTERCEPTOR, useClass: AuditInterceptor },
  ],
  exports: [AuditWriter],
})
export class AuditWriterModule {}
