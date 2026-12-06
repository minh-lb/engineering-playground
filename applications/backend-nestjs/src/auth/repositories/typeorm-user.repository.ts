import { AuditWriter } from '../../audit/audit-writer.js';
import type { EntityManager } from 'typeorm';
import type { Locale } from '../../i18n/locale.js';
import { Injectable } from '@nestjs/common';
import { DatabaseService } from '../../database/services/database.service.js';
import { users } from '../entities/auth-entities.js';
import type { User } from '../entities/auth-records.js';
import type { UserRepository } from './auth-repositories.js';

@Injectable()
export class TypeOrmUserRepository implements UserRepository {
  constructor(
    private readonly database: DatabaseService,
    private readonly audit: AuditWriter,
  ) {}

  private store(manager?: EntityManager) {
    return (manager ?? this.database.data).getRepository(users);
  }

  findByEmail(email: string): Promise<User | null> {
    return this.store().findOneBy({ email });
  }

  findByIdentity(
    issuer: string,
    subject: string,
    manager?: EntityManager,
  ): Promise<User | null> {
    return this.store(manager).findOneBy({
      oidcIssuer: issuer,
      oidcSubject: subject,
    });
  }

  async insertIfAbsent(user: User, manager?: EntityManager): Promise<void> {
    await this.store(manager)
      .createQueryBuilder()
      .insert()
      .values(user)
      .orIgnore()
      .execute();
  }
  async updatePreferredLocale(
    userId: string,
    preferredLocale: Locale,
  ): Promise<boolean> {
    return this.database.data.transaction(async (manager) => {
      const store = this.store(manager);
      const before = await store.findOne({
        where: { id: userId },
        lock: { mode: 'pessimistic_write' },
      });
      if (!before) return false;
      await store.update({ id: userId }, { preferredLocale });
      await this.audit.success(manager, {
        resourceId: userId,
        oldValues: { preferredLocale: before.preferredLocale },
        newValues: { preferredLocale },
      });
      return true;
    });
  }
}
