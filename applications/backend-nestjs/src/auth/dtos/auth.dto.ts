import type { User } from '../entities/auth-records.js';

export interface LoginCredentials {
  email: string;
  password: string;
}

export type PublicUser = Pick<User, 'id' | 'email' | 'displayName'>;

export interface AuthSessionResponse {
  user: PublicUser;
}

export function publicUser({ id, email, displayName }: User): PublicUser {
  return { id, email, displayName };
}
