import { Injectable, UnauthorizedException } from '@nestjs/common';
import { LessThanOrEqual, MoreThan } from 'typeorm';
import { sessions, users } from '../database/auth-entities.js';
import type { User } from '../database/auth-entities.js';
import { DatabaseService } from '../database/database.service.js';
import { newToken, tokenHash, validToken } from './auth-crypto.js';

export const sessionCookie = 'ep_session';
export const sessionMaxAge = 8 * 60 * 60 * 1000;
export type PublicUser = Pick<User, 'id' | 'email' | 'displayName'>;

export function publicUser({ id, email, displayName }: User): PublicUser {
  return { id, email, displayName };
}

@Injectable()
export class AuthSessionService {
  constructor(private readonly database: DatabaseService) {}

  async issue(userId: string, previous?: string): Promise<string> {
    const token = newToken();
    const createdAt = new Date();
    await this.database.data.transaction(async (manager) => {
      const store = manager.getRepository(sessions);
      if (validToken(previous))
        await store.delete({ tokenHash: tokenHash(previous) });
      await store.delete({ expiresAt: LessThanOrEqual(createdAt) });
      await store.insert({
        tokenHash: tokenHash(token),
        userId,
        createdAt,
        expiresAt: new Date(createdAt.getTime() + sessionMaxAge),
      });
    });
    return token;
  }

  async current(token?: string): Promise<PublicUser> {
    if (!validToken(token)) throw new UnauthorizedException();
    const session = await this.database.data.getRepository(sessions).findOneBy({
      tokenHash: tokenHash(token),
      expiresAt: MoreThan(new Date()),
    });
    if (!session) throw new UnauthorizedException();
    const user = await this.database.data
      .getRepository(users)
      .findOneBy({ id: session.userId });
    if (!user) throw new UnauthorizedException();
    return publicUser(user);
  }

  async revoke(token?: string): Promise<void> {
    if (!validToken(token)) return;
    await this.database.data
      .getRepository(sessions)
      .delete({ tokenHash: tokenHash(token) });
  }
}
