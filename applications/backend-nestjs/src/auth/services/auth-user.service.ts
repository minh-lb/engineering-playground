import { AuditWriter } from '../../audit/audit-writer.js';
import { defaultLocale } from '../../i18n/locale.js';
import type { EntityManager } from 'typeorm';
import type { Locale } from '../../i18n/locale.js';
import { AuthError } from '../utils/auth-error.js';
import { Inject, Injectable, UnauthorizedException } from '@nestjs/common';
import type { OnApplicationBootstrap } from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import type { User } from '../entities/auth-records.js';
import { USER_REPOSITORY } from '../repositories/auth-repositories.js';
import type { UserRepository } from '../repositories/auth-repositories.js';
import { normalizeEmail, validPassword } from '../utils/auth-config.js';
import { hashPassword, verifyPassword } from '../utils/auth-crypto.js';

@Injectable()
export class AuthUserService implements OnApplicationBootstrap {
  constructor(
    @Inject(USER_REPOSITORY) private readonly users: UserRepository,
    private readonly audit: AuditWriter,
  ) {}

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
    if (await this.users.findByEmail(email)) return;
    await this.users.insertIfAbsent({
      id: randomUUID(),
      email,
      displayName: 'Local Demo',
      preferredLocale: defaultLocale,
      passwordHash: await hashPassword(AUTH_SEED_PASSWORD),
      oidcIssuer: null,
      oidcSubject: null,
      createdAt: new Date(),
    });
  }

  async authenticate(email: string, password: string): Promise<User> {
    const user = await this.users.findByEmail(email);
    const valid = await verifyPassword(password, user?.passwordHash);
    if (!valid || !user) throw new AuthError('INVALID_CREDENTIALS');
    this.audit.identify(user.id);
    return user;
  }

  async setPreferredLocale(userId: string, locale: Locale): Promise<void> {
    if (!(await this.users.updatePreferredLocale(userId, locale)))
      throw new AuthError('UNAUTHENTICATED');
  }

  async forSso(
    issuer: string,
    subject: string,
    email: string,
    displayName: string,
    manager: EntityManager,
  ): Promise<User> {
    const identity = { oidcIssuer: issuer, oidcSubject: subject };
    const existing = await this.users.findByIdentity(issuer, subject, manager);
    if (existing) return existing;

    await this.users.insertIfAbsent(
      {
        id: randomUUID(),
        email,
        displayName,
        preferredLocale: defaultLocale,
        passwordHash: null,
        ...identity,
        createdAt: new Date(),
      },
      manager,
    );

    // A duplicate email may belong to another identity. Only an exact issuer+sub match can win.
    const user = await this.users.findByIdentity(issuer, subject, manager);
    if (!user) throw new UnauthorizedException('SSO account is unavailable');
    return user;
  }
}
