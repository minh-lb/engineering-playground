import type { EntityManager } from 'typeorm';
import { AuthError } from '../utils/auth-error.js';
import { Inject, Injectable } from '@nestjs/common';
import { publicUser } from '../dtos/auth.dto.js';
import type { PublicUser } from '../dtos/auth.dto.js';
import { SESSION_REPOSITORY } from '../repositories/auth-repositories.js';
import type { SessionRepository } from '../repositories/auth-repositories.js';
import { newToken, tokenHash, validToken } from '../utils/auth-crypto.js';

export const sessionCookie = 'ep_session';
export const sessionMaxAge = 8 * 60 * 60 * 1000;
@Injectable()
export class AuthSessionService {
  constructor(
    @Inject(SESSION_REPOSITORY) private readonly sessions: SessionRepository,
  ) {}

  async issue(
    userId: string,
    previous?: string,
    manager?: EntityManager,
  ): Promise<string> {
    const token = newToken();
    const createdAt = new Date();
    await this.sessions.rotate(
      {
        tokenHash: tokenHash(token),
        userId,
        createdAt,
        expiresAt: new Date(createdAt.getTime() + sessionMaxAge),
      },
      validToken(previous) ? tokenHash(previous) : undefined,
      manager,
    );
    return token;
  }

  async current(token?: string): Promise<PublicUser> {
    if (!validToken(token)) throw new AuthError('UNAUTHENTICATED');
    const user = await this.sessions.findActiveUser(
      tokenHash(token),
      new Date(),
    );
    if (!user) throw new AuthError('UNAUTHENTICATED');
    return publicUser(user);
  }

  async revoke(token?: string): Promise<void> {
    if (validToken(token)) await this.sessions.revoke(tokenHash(token));
  }
}
