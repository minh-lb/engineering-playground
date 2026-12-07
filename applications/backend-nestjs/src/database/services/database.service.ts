import {
  Injectable,
  Logger,
  ServiceUnavailableException,
} from '@nestjs/common';
import type { OnApplicationShutdown, OnModuleInit } from '@nestjs/common';
import { auditLogs } from '../../audit/audit-record.js';
import { Chat1796480000005 } from '../migrations/1796480000005-chat.js';
import { AuditEventName1796480000004 } from '../migrations/1796480000004-audit-event-name.js';
import { AuditLogs1796480000003 } from '../migrations/1796480000003-audit-logs.js';
import { DataSource } from 'typeorm';
import {
  categories,
  products,
  productImages,
  objectCleanup,
} from '../../catalog/entities/catalog-entities.js';
import { Catalog1796480000002 } from '../migrations/1796480000002-catalog.js';
import {
  oidcAttempts,
  sessions,
  users,
} from '../../auth/entities/auth-entities.js';
import { UserPreferredLocale1796480000001 } from '../migrations/1796480000001-user-preferred-locale.js';
import { Authentication1796480000000 } from '../migrations/1796480000000-authentication.js';

@Injectable()
export class DatabaseService implements OnModuleInit, OnApplicationShutdown {
  private readonly logger = new Logger(DatabaseService.name);
  private database?: DataSource;

  get data(): DataSource {
    if (!this.database?.isInitialized) {
      throw new ServiceUnavailableException('Database unavailable');
    }
    return this.database;
  }

  async onModuleInit(): Promise<void> {
    const { PGHOST, PGPORT, PGDATABASE, PGUSER, PGPASSWORD } = process.env;
    if (!PGHOST) return;

    const database = new DataSource({
      type: 'postgres',
      host: PGHOST,
      port: Number(PGPORT ?? 5432),
      database: PGDATABASE,
      username: PGUSER,
      password: PGPASSWORD,
      connectTimeoutMS: 2000,
      poolSize: 5,
      poolErrorHandler: () =>
        this.logger.warn('An idle PostgreSQL connection closed unexpectedly'),
      extra: { statement_timeout: 5000, query_timeout: 6000 },
      entities: [
        users,
        sessions,
        oidcAttempts,
        categories,
        products,
        productImages,
        objectCleanup,
        auditLogs,
      ],
      migrations: [
        Authentication1796480000000,
        UserPreferredLocale1796480000001,
        Catalog1796480000002,
        AuditLogs1796480000003,
        AuditEventName1796480000004,
        Chat1796480000005,
      ],
      synchronize: false,
    });
    try {
      await database.initialize();
      await database.runMigrations();
      this.database = database;
    } catch (error) {
      if (database.isInitialized) await database.destroy();
      throw error;
    }
  }

  async checkConnection(): Promise<void> {
    await this.data.query('SELECT 1');
  }

  async onApplicationShutdown(): Promise<void> {
    if (this.database?.isInitialized) await this.database.destroy();
  }
}
