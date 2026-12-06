import type { Locale } from '../../i18n/locale.js';

export interface User {
  id: string;
  email: string;
  displayName: string;
  preferredLocale: Locale;
  passwordHash: string | null;
  oidcIssuer: string | null;
  oidcSubject: string | null;
  createdAt: Date;
}

export interface Session {
  tokenHash: string;
  userId: string;
  createdAt: Date;
  expiresAt: Date;
}

export interface OidcAttempt {
  stateHash: string;
  browserHash: string;
  codeVerifier: string;
  nonce: string;
  expiresAt: Date;
}
