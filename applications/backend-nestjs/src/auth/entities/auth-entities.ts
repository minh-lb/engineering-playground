import { EntitySchema } from 'typeorm';

import type { OidcAttempt, Session, User } from './auth-records.js';

export const users = new EntitySchema<User>({
  name: 'User',
  tableName: 'users',
  columns: {
    id: { type: 'uuid', primary: true },
    email: { type: 'varchar', length: 254 },
    displayName: { type: 'varchar', length: 200, name: 'display_name' },
    preferredLocale: {
      type: 'varchar',
      length: 2,
      name: 'preferred_locale',
      default: 'vi',
    },
    passwordHash: { type: 'text', nullable: true, name: 'password_hash' },
    oidcIssuer: {
      type: 'varchar',
      length: 512,
      nullable: true,
      name: 'oidc_issuer',
    },
    oidcSubject: {
      type: 'varchar',
      length: 255,
      nullable: true,
      name: 'oidc_subject',
    },
    createdAt: { type: 'timestamptz', name: 'created_at' },
  },
});

export const sessions = new EntitySchema<Session>({
  name: 'Session',
  tableName: 'auth_sessions',
  columns: {
    tokenHash: { type: 'char', length: 64, primary: true, name: 'token_hash' },
    userId: { type: 'uuid', name: 'user_id' },
    createdAt: { type: 'timestamptz', name: 'created_at' },
    expiresAt: { type: 'timestamptz', name: 'expires_at' },
  },
});

export const oidcAttempts = new EntitySchema<OidcAttempt>({
  name: 'OidcAttempt',
  tableName: 'auth_oidc_attempts',
  columns: {
    stateHash: { type: 'char', length: 64, primary: true, name: 'state_hash' },
    browserHash: { type: 'char', length: 64, name: 'browser_hash' },
    codeVerifier: { type: 'varchar', length: 128, name: 'code_verifier' },
    nonce: { type: 'varchar', length: 128 },
    expiresAt: { type: 'timestamptz', name: 'expires_at' },
  },
});
