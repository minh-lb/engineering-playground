'use strict';

const { afterEach, beforeEach, test } = require('node:test');
const assert = require('node:assert/strict');
const { handler } = require('./authorizer.cjs');

const userId = 'f10592a9-7204-4d61-8ce0-378a76bf4a27';
const otherId = 'd5107d8e-234f-4f24-a010-404369cf89ef';
const token = 'header.payload.signature';
const callback = 'https://sandbox.example.com/api/chat/realtime/internal/session';
const callbackSecret = Buffer.alloc(32, 5).toString('base64url');
const originalFetch = global.fetch;

beforeEach(() => {
  process.env.SESSION_CHECK_URL = callback;
  process.env.SESSION_CHECK_SECRET = callbackSecret;
});
afterEach(() => {
  delete process.env.SESSION_CHECK_URL;
  delete process.env.SESSION_CHECK_SECRET;
  global.fetch = originalFetch;
});

const event = (operation = 'EVENT_SUBSCRIBE', channel = `/chat/${userId}`) => ({
  authorizationToken: token,
  requestContext: {
    operation,
    channel: operation === 'EVENT_CONNECT' ? null : channel,
    channelNamespaceName: operation === 'EVENT_CONNECT' ? null : 'chat',
  },
});

test('authorizes only connect and the current user channel, without caching', async () => {
  let lookups = 0;
  global.fetch = async (url, options) => {
    lookups++;
    assert.equal(url.href, callback);
    assert.equal(options.redirect, 'error');
    assert.equal(options.headers.authorization, `Bearer ${callbackSecret}`);
    assert.deepEqual(JSON.parse(options.body), { token });
    return Response.json({ userId });
  };
  assert.deepEqual(await handler(event('EVENT_CONNECT')), {
    isAuthorized: true,
    ttlOverride: 0,
  });
  assert.deepEqual(await handler(event()), { isAuthorized: true, ttlOverride: 0 });
  const denied = { isAuthorized: false, ttlOverride: 0 };
  assert.deepEqual(await handler(event('EVENT_SUBSCRIBE', `/chat/${otherId}`)), denied);
  assert.deepEqual(await handler(event('EVENT_SUBSCRIBE', '/chat/*')), denied);
  assert.deepEqual(await handler(event('EVENT_PUBLISH')), denied);
  assert.equal(lookups, 3);
});

test('denies subscriptions once the backend confirms the session is revoked', async () => {
  global.fetch = async () => Response.json({ userId });
  assert.equal((await handler(event())).isAuthorized, true);
  global.fetch = async () => new Response(null, { status: 401 });
  assert.equal((await handler(event())).isAuthorized, false);
});

test('requires a configured HTTPS introspection route', async () => {
  process.env.SESSION_CHECK_URL = callback.replace('https:', 'http:');
  let lookedUp = false;
  global.fetch = async () => {
    lookedUp = true;
    return Response.json({ userId });
  };
  assert.equal((await handler(event())).isAuthorized, false);
  assert.equal(lookedUp, false);
});
