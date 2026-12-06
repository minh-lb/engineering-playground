import type { User } from '../entities/auth-records.js';

export interface LoginCredentials {
  email: string;
  password: string;
}

export type PublicUser = Pick<
  User,
  'id' | 'email' | 'displayName' | 'preferredLocale'
>;

export interface AuthSessionResponse {
  user: PublicUser;
}

export function publicUser({
  id,
  email,
  displayName,
  preferredLocale,
}: User): PublicUser {
  return { id, email, displayName, preferredLocale };
}
