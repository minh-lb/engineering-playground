import { Injectable, UnauthorizedException } from '@nestjs/common';
import type { OnApplicationBootstrap } from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import { users } from '../database/auth-entities.js';
import type { User } from '../database/auth-entities.js';
import { DatabaseService } from '../database/database.service.js';
import { normalizeEmail, validPassword } from './auth-config.js';
import { hashPassword, verifyPassword } from './auth-crypto.js';

@Injectable()
export class AuthUserService implements OnApplicationBootstrap {
  constructor(private readonly database: DatabaseService) {}

  async onApplicationBootstrap(): Promise<void> {
    const { AUTH_SEED_EMAIL, AUTH_SEED_PASSWORD, NODE_ENV } = process.env;
    if (!AUTH_SEED_EMAIL && !AUTH_SEED_PASSWORD) return;
    const email = normalizeEmail(AUTH_SEED_EMAIL);
    if (
      NODE_ENV === 'production' ||
      !email ||
      !validPassword(AUTH_SEED_PASSWORD) ||
      AUTH_SEED_PASSWORD.length < 12
    ) {
      throw new Error(
        'Set both valid development seed credentials (password at least 12 characters), or remove them',
      );
    }
    if (await this.database.data.getRepository(users).existsBy({ email }))
      return;
    await this.insert({
      id: randomUUID(),
      email,
      displayName: 'Local Demo',
      passwordHash: await hashPassword(AUTH_SEED_PASSWORD),
      oidcIssuer: null,
      oidcSubject: null,
      createdAt: new Date(),
    });
  }

  async authenticate(email: string, password: string): Promise<User> {
    const user = await this.database.data
      .getRepository(users)
      .findOneBy({ email });
    const valid = await verifyPassword(password, user?.passwordHash);
    if (!valid || !user)
      throw new UnauthorizedException('Invalid email or password');
    return user;
  }

  async forSso(
    issuer: string,
    subject: string,
    email: string,
    displayName: string,
  ): Promise<User> {
    const store = this.database.data.getRepository(users);
    const identity = { oidcIssuer: issuer, oidcSubject: subject };
    const existing = await store.findOneBy(identity);
    if (existing) return existing;

    await this.insert({
      id: randomUUID(),
      email,
      displayName,
      passwordHash: null,
      ...identity,
      createdAt: new Date(),
    });

    // A duplicate email may belong to another identity. Only an exact issuer+sub match can win.
    const user = await store.findOneBy(identity);
    if (!user) throw new UnauthorizedException('SSO account is unavailable');
    return user;
  }

  private async insert(user: User): Promise<void> {
    await this.database.data
      .getRepository(users)
      .createQueryBuilder()
      .insert()
      .values(user)
      .orIgnore()
      .execute();
  }
}
