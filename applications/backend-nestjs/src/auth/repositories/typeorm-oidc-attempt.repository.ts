import { Injectable } from '@nestjs/common';
import { LessThanOrEqual } from 'typeorm';
import { DatabaseService } from '../../database/services/database.service.js';
import { oidcAttempts } from '../entities/auth-entities.js';
import type { OidcAttempt } from '../entities/auth-records.js';
import type {
  ConsumedOidcAttempt,
  OidcAttemptRepository,
} from './auth-repositories.js';

@Injectable()
export class TypeOrmOidcAttemptRepository implements OidcAttemptRepository {
  constructor(private readonly database: DatabaseService) {}

  async store(attempt: OidcAttempt, now: Date): Promise<void> {
    const store = this.database.data.getRepository(oidcAttempts);
    await store.delete({ expiresAt: LessThanOrEqual(now) });
    await store.insert(attempt);
  }

  async consume(
    stateHash: string,
    browserHash: string,
  ): Promise<ConsumedOidcAttempt | undefined> {
    // A single DELETE ... RETURNING makes an attempt usable at most once, even under concurrent callbacks.
    const result = await this.database.data
      .getRepository(oidcAttempts)
      .createQueryBuilder()
      .delete()
      .where(
        'state_hash = :stateHash AND browser_hash = :browserHash AND expires_at > CURRENT_TIMESTAMP',
        {
          stateHash,
          browserHash,
        },
      )
      .returning(['codeVerifier', 'nonce'])
      .execute();
    const [row] = result.raw as { code_verifier: string; nonce: string }[];
    return row
      ? { codeVerifier: row.code_verifier, nonce: row.nonce }
      : undefined;
  }
}
