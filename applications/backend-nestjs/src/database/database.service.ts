import { Injectable, Logger } from '@nestjs/common';
import type { OnApplicationShutdown } from '@nestjs/common';
import { Pool } from 'pg';

@Injectable()
export class DatabaseService implements OnApplicationShutdown {
  private readonly logger = new Logger(DatabaseService.name);
  private readonly pool = this.createPool();

  async checkConnection(): Promise<void> {
    if (!this.pool) {
      throw new Error('PostgreSQL is not configured');
    }

    await this.pool.query('SELECT 1');
  }

  async onApplicationShutdown(): Promise<void> {
    await this.pool?.end();
  }

  private createPool(): Pool | undefined {
    if (!process.env.PGHOST) {
      return undefined;
    }

    // Pool reads the standard PG* environment variables from Compose.
    const pool = new Pool({
      max: 5,
      connectionTimeoutMillis: 2000,
      statement_timeout: 2000,
      query_timeout: 2000,
    });
    pool.on('error', () =>
      this.logger.warn('An idle PostgreSQL connection closed unexpectedly'),
    );
    return pool;
  }
}
