import type { Locale } from '../../i18n/locale.js';
import { Injectable } from '@nestjs/common';
import { DatabaseService } from '../../database/services/database.service.js';
import { users } from '../entities/auth-entities.js';
import type { User } from '../entities/auth-records.js';
import type { UserRepository } from './auth-repositories.js';

@Injectable()
export class TypeOrmUserRepository implements UserRepository {
  constructor(private readonly database: DatabaseService) {}

  private get store() {
    return this.database.data.getRepository(users);
  }

  findByEmail(email: string): Promise<User | null> {
    return this.store.findOneBy({ email });
  }

  findByIdentity(issuer: string, subject: string): Promise<User | null> {
    return this.store.findOneBy({ oidcIssuer: issuer, oidcSubject: subject });
  }

  async insertIfAbsent(user: User): Promise<void> {
    await this.store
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
    const result = await this.store.update({ id: userId }, { preferredLocale });
    return result.affected === 1;
  }
}
