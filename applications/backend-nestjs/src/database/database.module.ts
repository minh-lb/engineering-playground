import { Module } from '@nestjs/common';
import { DatabaseController } from './controllers/database.controller.js';
import { DatabaseService } from './services/database.service.js';

@Module({
  controllers: [DatabaseController],
  providers: [DatabaseService],
  exports: [DatabaseService],
})
export class DatabaseModule {}
