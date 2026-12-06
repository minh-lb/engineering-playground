import type { EntityManager } from 'typeorm';
import type { Locale } from '../../i18n/locale.js';
import type { OidcAttempt, Session, User } from '../entities/auth-records.js';

export const USER_REPOSITORY = Symbol('UserRepository');
export const SESSION_REPOSITORY = Symbol('SessionRepository');
export const OIDC_ATTEMPT_REPOSITORY = Symbol('OidcAttemptRepository');

export interface UserRepository {
  findByEmail(email: string): Promise<User | null>;
  findByIdentity(
    issuer: string,
    subject: string,
    manager?: EntityManager,
  ): Promise<User | null>;
  insertIfAbsent(user: User, manager?: EntityManager): Promise<void>;
  updatePreferredLocale(userId: string, locale: Locale): Promise<boolean>;
}

export interface SessionRepository {
  rotate(
    session: Session,
    previousTokenHash?: string,
    manager?: EntityManager,
  ): Promise<void>;
  findActiveUser(tokenHash: string, now: Date): Promise<User | null>;
  revoke(tokenHash: string): Promise<void>;
}

export type ConsumedOidcAttempt = Pick<OidcAttempt, 'codeVerifier' | 'nonce'>;

export interface OidcAttemptRepository {
  store(attempt: OidcAttempt, now: Date): Promise<void>;
  consume(
    stateHash: string,
    browserHash: string,
  ): Promise<ConsumedOidcAttempt | undefined>;
}
