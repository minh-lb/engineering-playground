export interface User {
  id: string;
  email: string;
  displayName: string;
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
