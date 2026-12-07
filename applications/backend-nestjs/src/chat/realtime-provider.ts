import { defaultProvider } from '@aws-sdk/credential-provider-node';
import { Injectable } from '@nestjs/common';
import { Hash } from '@smithy/core/serde';
import { SignatureV4 } from '@smithy/signature-v4';
import { CompactEncrypt, SignJWT, compactDecrypt, jwtVerify } from 'jose';
import { hkdfSync, timingSafeEqual } from 'node:crypto';

import { tokenHash, validToken } from '../auth/utils/auth-crypto.js';
import { isUuid } from '../common/uuid.js';

const issuer = 'engineering-playground/chat';
const ticketTtlSeconds = 120;
const compactTicket = /^[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+$/;
const hashPattern = /^[0-9a-f]{64}$/;
const channel = (userId: string) => `/chat/${userId}`;

type AppSyncConfig = {
  mode: 'appsync';
  http: URL;
  websocket: URL;
  region: string;
  audience: string;
  signingKey: Uint8Array;
  encryptionKey: Uint8Array;
  introspectionSecret: string;
};
type RealtimeConfig = AppSyncConfig | { mode: 'local' };

export type ChatRealtimeTicket =
  | { mode: 'local' }
  | {
      mode: 'appsync';
      endpoint: string;
      host: string;
      channel: string;
      token: string;
      expiresAt: string;
    };

function secret(value: string | undefined, name: string): Buffer {
  if (!value || !/^[A-Za-z0-9_-]{43}$/.test(value))
    throw new Error(`${name} must be 32 random bytes in base64url`);
  const decoded = Buffer.from(value, 'base64url');
  if (decoded.toString('base64url') !== value)
    throw new Error(`${name} must be 32 random bytes in base64url`);
  return decoded;
}

function loadConfig(): RealtimeConfig {
  const mode = process.env.CHAT_REALTIME_MODE ?? 'local';
  if (mode === 'local' && process.env.NODE_ENV !== 'production')
    return { mode };
  if (mode !== 'appsync')
    throw new Error('Production chat requires CHAT_REALTIME_MODE=appsync');

  const region = process.env.AWS_REGION ?? '';
  if (!/^[a-z]{2}(?:-[a-z]+)+-\d+$/.test(region))
    throw new Error('AWS_REGION is required for AppSync');
  let http: URL;
  let websocket: URL;
  try {
    http = new URL(process.env.CHAT_APPSYNC_HTTP_URL ?? '');
    websocket = new URL(process.env.CHAT_APPSYNC_WS_URL ?? '');
  } catch {
    throw new Error('AWS AppSync endpoints must be valid URLs');
  }
  const expectedSuffix = `appsync-api.${region}.amazonaws.com`;
  const apiId = http.hostname.split('.')[0];
  if (
    !/^[a-z0-9]+$/.test(apiId ?? '') ||
    http.href !== `https://${apiId}.${expectedSuffix}/event` ||
    websocket.href !==
      `wss://${apiId}.appsync-realtime-api.${region}.amazonaws.com/event/realtime`
  ) {
    throw new Error('AWS AppSync endpoints must match the same API and region');
  }

  const audience = process.env.CHAT_REALTIME_AUDIENCE ?? '';
  if (!/^[A-Za-z0-9:_-]{8,128}$/.test(audience))
    throw new Error('CHAT_REALTIME_AUDIENCE is required for AppSync');
  const key = secret(
    process.env.CHAT_REALTIME_JWT_KEY,
    'CHAT_REALTIME_JWT_KEY',
  );
  const introspectionSecret = process.env.CHAT_REALTIME_INTROSPECTION_SECRET;
  const callbackKey = secret(
    introspectionSecret,
    'CHAT_REALTIME_INTROSPECTION_SECRET',
  );
  if (timingSafeEqual(key, callbackKey))
    throw new Error('Chat realtime keys must be independent');

  const derive = (purpose: string) =>
    new Uint8Array(hkdfSync('sha256', key, issuer, purpose, 32));
  return {
    mode,
    http,
    websocket,
    region,
    audience,
    signingKey: derive('ticket-signing-v1'),
    encryptionKey: derive('session-encryption-v1'),
    introspectionSecret: callbackKey.toString('base64url'),
  };
}

@Injectable()
export class ChatRealtime {
  private readonly config = loadConfig();
  private readonly signer =
    this.config.mode === 'appsync'
      ? new SignatureV4({
          credentials: defaultProvider({ timeout: 750, maxRetries: 0 }),
          region: this.config.region,
          service: 'appsync',
          sha256: Hash.bind(null, 'sha256'),
        })
      : undefined;

  async issue(
    userId: string,
    session: string | undefined,
  ): Promise<ChatRealtimeTicket> {
    const config = this.config;
    if (config.mode === 'local') return { mode: 'local' };
    if (!isUuid(userId) || !validToken(session))
      throw new Error(
        'A verified session is required for realtime authorization',
      );

    // Keep the session's lookup digest outside the browser-readable JWT claims.
    const sid = await new CompactEncrypt(Buffer.from(tokenHash(session)))
      .setProtectedHeader({ alg: 'dir', enc: 'A256GCM' })
      .encrypt(config.encryptionKey);
    const now = Math.floor(Date.now() / 1000);
    const expires = now + ticketTtlSeconds;
    const token = await new SignJWT({ sid })
      .setProtectedHeader({ alg: 'HS256', typ: 'JWT' })
      .setIssuer(issuer)
      .setAudience(config.audience)
      .setSubject(userId)
      .setIssuedAt(now)
      .setExpirationTime(expires)
      .sign(config.signingKey);
    return {
      mode: 'appsync',
      endpoint: config.websocket.href,
      host: config.http.host,
      channel: channel(userId),
      token,
      expiresAt: new Date(expires * 1000).toISOString(),
    };
  }

  async introspect(
    authorization: string | undefined,
    token: unknown,
  ): Promise<{ userId: string; sessionHash: string } | undefined> {
    const config = this.config;
    if (config.mode !== 'appsync' || !authorization) return;
    const expected = Buffer.from(`Bearer ${config.introspectionSecret}`);
    const supplied = Buffer.from(authorization);
    if (
      expected.length !== supplied.length ||
      !timingSafeEqual(expected, supplied)
    )
      return;
    if (
      typeof token !== 'string' ||
      token.length > 1024 ||
      !compactTicket.test(token)
    )
      return;

    try {
      const { payload } = await jwtVerify(token, config.signingKey, {
        issuer,
        audience: config.audience,
        algorithms: ['HS256'],
        typ: 'JWT',
        maxTokenAge: ticketTtlSeconds,
        requiredClaims: ['exp', 'iat', 'sub', 'sid'],
      });
      if (
        typeof payload.sub !== 'string' ||
        !isUuid(payload.sub) ||
        typeof payload.sid !== 'string' ||
        payload.iat === undefined ||
        payload.exp === undefined ||
        payload.exp - payload.iat !== ticketTtlSeconds
      )
        return;
      const { plaintext } = await compactDecrypt(
        payload.sid,
        config.encryptionKey,
        {
          keyManagementAlgorithms: ['dir'],
          contentEncryptionAlgorithms: ['A256GCM'],
        },
      );
      const sessionHash = Buffer.from(plaintext).toString('utf8');
      if (hashPattern.test(sessionHash))
        return { userId: payload.sub, sessionHash };
    } catch {
      // Do not expose signatures, ticket contents, or verification diagnostics.
      return;
    }
  }

  async publish(recipientId: string, event: unknown): Promise<void> {
    const config = this.config;
    if (config.mode === 'local') return;
    if (!this.signer || !isUuid(recipientId))
      throw new Error('Invalid AppSync publish recipient');

    const body = JSON.stringify({
      channel: channel(recipientId),
      events: [JSON.stringify(event)],
    });
    const timeout = AbortSignal.timeout(2000);
    const request = await withDeadline(
      this.signer.sign({
        body,
        headers: { host: config.http.host, 'content-type': 'application/json' },
        hostname: config.http.hostname,
        method: 'POST',
        path: config.http.pathname,
        protocol: config.http.protocol,
      }),
      timeout,
    );
    const response = await fetch(config.http, {
      method: request.method,
      headers: request.headers,
      body,
      redirect: 'error',
      signal: timeout,
    });
    if (!response.ok) {
      await response.body?.cancel();
      throw new Error(`AppSync publish returned HTTP ${response.status}`);
    }
    const result: unknown = await response.json();
    if (!confirmed(result)) throw new Error('AppSync did not confirm publish');
  }
}

function confirmed(result: unknown): boolean {
  if (result === null || typeof result !== 'object') return false;
  const { failed, successful } = result as {
    failed?: unknown;
    successful?: unknown;
  };
  return (
    Array.isArray(failed) &&
    failed.length === 0 &&
    Array.isArray(successful) &&
    successful.length === 1 &&
    successful[0]?.index === 0
  );
}

// Keep credential resolution inside the same deadline as the HTTP call. A slow
// credential source may finish in the SDK, but cannot hold the outbox row lock.
async function withDeadline<T>(
  run: Promise<T>,
  signal: AbortSignal,
): Promise<T> {
  let cancel: (() => void) | undefined;
  const timeout = new Promise<never>((_, reject) => {
    cancel = () => reject(new Error('AppSync publish timed out'));
    signal.addEventListener('abort', cancel, { once: true });
  });
  try {
    return await Promise.race([run, timeout]);
  } finally {
    if (cancel) signal.removeEventListener('abort', cancel);
  }
}
