import { Injectable } from '@nestjs/common';
import { LessThanOrEqual, MoreThan } from 'typeorm';
import { DatabaseService } from '../../database/services/database.service.js';
import { sessions, users } from '../entities/auth-entities.js';
import type { Session, User } from '../entities/auth-records.js';
import type { SessionRepository } from './auth-repositories.js';

@Injectable()
export class TypeOrmSessionRepository implements SessionRepository {
  constructor(private readonly database: DatabaseService) {}

  async rotate(session: Session, previousTokenHash?: string): Promise<void> {
    await this.database.data.transaction(async (manager) => {
      const store = manager.getRepository(sessions);
      if (previousTokenHash)
        await store.delete({ tokenHash: previousTokenHash });
      await store.delete({ expiresAt: LessThanOrEqual(session.createdAt) });
      await store.insert(session);
    });
  }

  async findActiveUser(tokenHash: string, now: Date): Promise<User | null> {
    const data = this.database.data;
    const session = await data.getRepository(sessions).findOneBy({
      tokenHash,
      expiresAt: MoreThan(now),
    });
    return session
      ? data.getRepository(users).findOneBy({ id: session.userId })
      : null;
  }

  async revoke(tokenHash: string): Promise<void> {
    await this.database.data.getRepository(sessions).delete({ tokenHash });
  }
}
