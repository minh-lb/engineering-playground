import type { EntityManager } from 'typeorm';
import { AuditWriter } from '../../audit/audit-writer.js';
import { Injectable } from '@nestjs/common';
import { LessThanOrEqual, MoreThan } from 'typeorm';
import { DatabaseService } from '../../database/services/database.service.js';
import { sessions, users } from '../entities/auth-entities.js';
import type { Session, User } from '../entities/auth-records.js';
import type { SessionRepository } from './auth-repositories.js';

@Injectable()
export class TypeOrmSessionRepository implements SessionRepository {
  constructor(
    private readonly database: DatabaseService,
    private readonly audit: AuditWriter,
  ) {}

  async rotate(
    session: Session,
    previousTokenHash?: string,
    current?: EntityManager,
  ): Promise<void> {
    const rotate = async (manager: EntityManager) => {
      const store = manager.getRepository(sessions);
      if (previousTokenHash)
        await store.delete({ tokenHash: previousTokenHash });
      await store.delete({ expiresAt: LessThanOrEqual(session.createdAt) });
      await store.insert(session);
      await this.audit.success(manager, { userId: session.userId });
    };
    if (current) await rotate(current);
    else await this.database.data.transaction(rotate);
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
    await this.database.data.transaction(async (manager) => {
      const store = manager.getRepository(sessions);
      const session = await store.findOne({
        where: { tokenHash, expiresAt: MoreThan(new Date()) },
        lock: { mode: 'pessimistic_write' },
      });
      if (session) this.audit.identify(session.userId);
      await store.delete({ tokenHash });
      if (session) await this.audit.success(manager);
    });
  }
}
