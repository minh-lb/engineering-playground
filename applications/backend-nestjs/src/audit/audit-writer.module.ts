import { Module } from '@nestjs/common';
import { DatabaseModule } from '../database/database.module.js';
import { AuditInterceptor } from './audit-interceptor.js';
import { AuditWriter } from './audit-writer.js';

@Module({
  imports: [DatabaseModule],
  providers: [AuditWriter, AuditInterceptor],
  exports: [AuditWriter, AuditInterceptor],
})
export class AuditWriterModule {}
