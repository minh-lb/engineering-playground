import { Controller, Get, ServiceUnavailableException } from '@nestjs/common';
import { DatabaseService } from '../services/database.service.js';

@Controller('health')
export class DatabaseController {
  constructor(private readonly database: DatabaseService) {}

  @Get('db')
  async check(): Promise<{ status: 'ok' }> {
    try {
      await this.database.checkConnection();
      return { status: 'ok' };
    } catch {
      throw new ServiceUnavailableException('Database unavailable');
    }
  }
}
