import { Injectable, UnauthorizedException } from '@nestjs/common';
import * as oidc from 'openid-client';
import { LessThanOrEqual } from 'typeorm';
import { oidcAttempts } from '../database/auth-entities.js';
import { DatabaseService } from '../database/database.service.js';
import { appOrigin, normalizeEmail } from './auth-config.js';
import { newToken, tokenHash, validToken } from './auth-crypto.js';
import { AuthUserService } from './auth-user.service.js';
import type { User } from '../database/auth-entities.js';

export const oidcBrowserCookie = 'ep_oidc';
export const oidcMaxAge = 10 * 60 * 1000;
const callbackPath = '/api/auth/sso/callback';

@Injectable()
export class AuthOidcService {
  private configPromise?: Promise<oidc.Configuration>;

  constructor(
    private readonly database: DatabaseService,
    private readonly users: AuthUserService,
  ) {}

  async start(): Promise<{ url: string; browser: string }> {
    const config = await this.config();
    const state = newToken();
    const nonce = oidc.randomNonce();
    const browser = newToken();
    const codeVerifier = oidc.randomPKCECodeVerifier();
    const now = new Date();
    const authorize = oidc.buildAuthorizationUrl(config, {
      redirect_uri: new URL(callbackPath, appOrigin()).href,
      scope: 'openid profile email',
      code_challenge: await oidc.calculatePKCECodeChallenge(codeVerifier),
      code_challenge_method: 'S256',
      state,
      nonce,
    });

    const attempts = this.database.data.getRepository(oidcAttempts);
    await attempts.delete({ expiresAt: LessThanOrEqual(now) });
    await attempts.insert({
      stateHash: tokenHash(state),
      browserHash: tokenHash(browser),
      codeVerifier,
      nonce,
      expiresAt: new Date(now.getTime() + oidcMaxAge),
    });

    return { url: authorize.href, browser };
  }

  async finish(requestUrl: string, browser?: string): Promise<User> {
    const callback = new URL(callbackPath, appOrigin());
    // Use only the query from the request. Never trust Host or X-Forwarded-Proto.
    callback.search = requestUrl.includes('?')
      ? requestUrl.slice(requestUrl.indexOf('?'))
      : '';
    const state = callback.searchParams.get('state') ?? undefined;
    if (!validToken(state) || !validToken(browser))
      throw new UnauthorizedException();
    const attempt = await this.consume(state, browser);
    if (!attempt) throw new UnauthorizedException();

    const config = await this.config();
    const tokens = await oidc.authorizationCodeGrant(config, callback, {
      pkceCodeVerifier: attempt.codeVerifier,
      expectedNonce: attempt.nonce,
      expectedState: state,
    });
    const claims = tokens.claims();
    const email = normalizeEmail(claims?.email);
    if (
      !claims ||
      claims.email_verified !== true ||
      !email ||
      !claims.sub ||
      claims.sub.length > 255
    ) {
      throw new UnauthorizedException();
    }
    const name = typeof claims.name === 'string' ? claims.name.trim() : '';
    return this.users.forSso(
      claims.iss,
      claims.sub,
      email,
      (name || email).slice(0, 200),
    );
  }

  private async consume(state: string, browser: string) {
    const result = await this.database.data
      .getRepository(oidcAttempts)
      .createQueryBuilder()
      .delete()
      .where(
        'state_hash = :state AND browser_hash = :browser AND expires_at > CURRENT_TIMESTAMP',
        {
          state: tokenHash(state),
          browser: tokenHash(browser),
        },
      )
      .returning(['codeVerifier', 'nonce'])
      .execute();
    const [row] = result.raw as { code_verifier: string; nonce: string }[];
    return row
      ? { codeVerifier: row.code_verifier, nonce: row.nonce }
      : undefined;
  }

  private config(): Promise<oidc.Configuration> {
    this.configPromise ??= this.discover().catch((error: unknown) => {
      this.configPromise = undefined;
      throw error;
    });
    return this.configPromise;
  }

  private async discover(): Promise<oidc.Configuration> {
    const {
      KEYCLOAK_ISSUER,
      KEYCLOAK_CLIENT_ID,
      KEYCLOAK_INTERNAL_ORIGIN,
      NODE_ENV,
    } = process.env;
    if (!KEYCLOAK_ISSUER || !KEYCLOAK_CLIENT_ID)
      throw new Error('Keycloak is not configured');
    const issuer = new URL(KEYCLOAK_ISSUER);
    if (issuer.hostname === new URL(appOrigin()).hostname) {
      throw new Error('Keycloak and application must use different hostnames');
    }
    const local =
      issuer.protocol === 'http:' &&
      (['localhost', '127.0.0.1', '[::1]'].includes(issuer.hostname) ||
        issuer.hostname.endsWith('.localhost')) &&
      NODE_ENV !== 'production';
    if (
      (!local && issuer.protocol !== 'https:') ||
      issuer.username ||
      issuer.password ||
      issuer.search ||
      issuer.hash ||
      issuer.href.length > 512
    ) {
      throw new Error('Invalid Keycloak issuer');
    }
    const internal = KEYCLOAK_INTERNAL_ORIGIN
      ? new URL(KEYCLOAK_INTERNAL_ORIGIN)
      : undefined;
    if (
      internal &&
      ((!local && internal.protocol !== 'https:') ||
        !['http:', 'https:'].includes(internal.protocol) ||
        internal.href !== `${internal.origin}/`)
    ) {
      throw new Error('Invalid internal Keycloak origin');
    }
    const fetchIssuer: oidc.CustomFetch = (requestUrl, options) => {
      const target = new URL(requestUrl);
      if (
        target.origin !== issuer.origin ||
        target.username ||
        target.password
      ) {
        throw new Error('Unexpected Keycloak endpoint');
      }
      const destination = internal ? new URL(internal) : target;
      destination.pathname = target.pathname;
      destination.search = target.search;
      const body =
        options.body instanceof Uint8Array
          ? Uint8Array.from(options.body)
          : options.body;
      return fetch(destination, { ...options, body, redirect: 'error' });
    };
    const config = await oidc.discovery(
      issuer,
      KEYCLOAK_CLIENT_ID,
      undefined,
      oidc.None(),
      {
        timeout: 5,
        [oidc.customFetch]: fetchIssuer,
        execute: [
          ...(local ? [oidc.allowInsecureRequests] : []),
          oidc.enableNonRepudiationChecks,
        ],
      },
    );
    const authorize = config.serverMetadata().authorization_endpoint;
    if (!authorize || new URL(authorize).origin !== issuer.origin)
      throw new Error('Invalid Keycloak authorization endpoint');
    return config;
  }
}
