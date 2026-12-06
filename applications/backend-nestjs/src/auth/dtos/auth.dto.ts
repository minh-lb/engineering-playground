import { canViewAuditLogs } from '../../audit/audit-access.js';
import type { User } from '../entities/auth-records.js';

export interface LoginCredentials {
  email: string;
  password: string;
}

export type PublicUser = Pick<
  User,
  'id' | 'email' | 'displayName' | 'preferredLocale'
> & { canViewAuditLogs: boolean };

export interface AuthSessionResponse {
  user: PublicUser;
}

export function publicUser({
  id,
  email,
  displayName,
  preferredLocale,
}: User): PublicUser {
  return {
    id,
    email,
    displayName,
    preferredLocale,
    canViewAuditLogs: canViewAuditLogs(email),
  };
}
