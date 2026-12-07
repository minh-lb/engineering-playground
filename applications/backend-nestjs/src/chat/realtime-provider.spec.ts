import { describe, it, expect, afterEach, vi } from 'vitest';
import { decodeJwt } from 'jose';
import { tokenHash } from '../auth/utils/auth-crypto.js';
import { ChatRealtime } from './realtime-provider.js';

const user = 'f10592a9-7204-4d61-8ce0-378a76bf4a27';
const http = 'https://abc123.appsync-api.us-east-1.amazonaws.com/event';
const websocket =
  'wss://abc123.appsync-realtime-api.us-east-1.amazonaws.com/event/realtime';
const cookie = Buffer.alloc(32, 10).toString('base64url');
const signingKey = Buffer.alloc(32, 11).toString('base64url');
const callbackSecret = Buffer.alloc(32, 12).toString('base64url');
const authorization = `Bearer ${callbackSecret}`;

function appSync(audience = '123456789012:us-east-1:chat-test'): ChatRealtime {
  vi.stubEnv('CHAT_REALTIME_MODE', 'appsync');
  vi.stubEnv('AWS_REGION', 'us-east-1');
  vi.stubEnv('CHAT_APPSYNC_HTTP_URL', http);
  vi.stubEnv('CHAT_APPSYNC_WS_URL', websocket);
  vi.stubEnv('CHAT_REALTIME_AUDIENCE', audience);
  vi.stubEnv('CHAT_REALTIME_JWT_KEY', signingKey);
  vi.stubEnv('CHAT_REALTIME_INTROSPECTION_SECRET', callbackSecret);
  vi.stubEnv('AWS_ACCESS_KEY_ID', 'dummy-access-key');
  vi.stubEnv('AWS_SECRET_ACCESS_KEY', 'dummy-secret-key');
  vi.stubEnv('AWS_SESSION_TOKEN', 'dummy-session');
  vi.stubEnv('AWS_PROFILE', undefined);
  return new ChatRealtime();
}

describe('chat realtime transport', () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
    vi.useRealTimers();
  });

  it('does not touch AWS in local mode and forbids local mode in production', async () => {
    vi.stubEnv('CHAT_REALTIME_MODE', 'local');
    const fetch = vi.fn();
    vi.stubGlobal('fetch', fetch);
    const realtime = new ChatRealtime();
    await expect(realtime.issue(user, cookie)).resolves.toEqual({
      mode: 'local',
    });
    await expect(realtime.publish(user, {})).resolves.toBeUndefined();
    expect(fetch).not.toHaveBeenCalled();
    vi.stubEnv('NODE_ENV', 'production');
    expect(() => new ChatRealtime()).toThrow(/requires.*appsync/);
  });

  it('issues a short-lived ticket bound to one account, session and audience', async () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-12-07T00:00:00.000Z'));
    const realtime = appSync();
    const ticket = await realtime.issue(user, cookie);
    expect(ticket).toMatchObject({
      mode: 'appsync',
      channel: `/chat/${user}`,
      endpoint: websocket,
      host: new URL(http).host,
      expiresAt: '2026-12-07T00:02:00.000Z',
    });
    if (ticket.mode !== 'appsync')
      throw new Error('Expected an AppSync ticket');
    const payload = decodeJwt(ticket.token);
    expect(payload.sid).not.toBe(tokenHash(cookie));
    expect(JSON.stringify(payload)).not.toContain(cookie);
    await expect(
      realtime.introspect(authorization, ticket.token),
    ).resolves.toEqual({
      userId: user,
      sessionHash: tokenHash(cookie),
    });
    await expect(
      realtime.introspect(undefined, ticket.token),
    ).resolves.toBeUndefined();
    await expect(
      appSync('123456789012:us-east-1:other-stack').introspect(
        authorization,
        ticket.token,
      ),
    ).resolves.toBeUndefined();
    vi.setSystemTime(new Date('2026-12-07T00:02:00.000Z'));
    await expect(
      realtime.introspect(authorization, ticket.token),
    ).resolves.toBeUndefined();
  });

  it('signs backend HTTP publishes with a role and accepts only a confirmed event', async () => {
    const realtime = appSync();
    const fetch = vi.fn<typeof globalThis.fetch>();
    vi.stubGlobal('fetch', fetch);
    const event = { eventId: 'evt-1', type: 'message.created' };
    fetch.mockResolvedValueOnce(
      Response.json({
        failed: [],
        successful: [{ index: 0, identifier: 'event' }],
      }),
    );
    await expect(realtime.publish(user, event)).resolves.toBeUndefined();
    const [target, request] = fetch.mock.calls[0] ?? [];
    expect(target instanceof URL && target.href).toBe(http);
    expect(request?.method).toBe('POST');
    expect(request?.redirect).toBe('error');
    const headers = new Headers(request?.headers);
    expect(headers.get('authorization')).toMatch(
      /^AWS4-HMAC-SHA256 Credential=dummy-access-key\/\d{8}\/us-east-1\/appsync\/aws4_request,/,
    );
    expect(headers.get('x-amz-security-token')).toBe('dummy-session');
    expect(request?.body).toBe(
      JSON.stringify({
        channel: `/chat/${user}`,
        events: [JSON.stringify(event)],
      }),
    );
    fetch.mockResolvedValueOnce(
      Response.json({ failed: [{ index: 0 }], successful: [] }),
    );
    await expect(realtime.publish(user, event)).rejects.toThrow(
      'did not confirm',
    );
    fetch.mockResolvedValueOnce(new Response(null, { status: 503 }));
    await expect(realtime.publish(user, event)).rejects.toThrow('HTTP 503');
  });
});
