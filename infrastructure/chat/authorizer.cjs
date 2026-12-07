'use strict';

const rejected = Object.freeze({ isAuthorized: false, ttlOverride: 0 });
const userIdPattern = /^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/;
const compactTicket = /^[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+$/;
const channelPattern = /^\/chat\/[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/;

exports.handler = async (event) => {
  const token = event?.authorizationToken;
  const context = event?.requestContext;
  if (typeof token !== 'string' || token.length > 1024 || !compactTicket.test(token))
    return rejected;

  const operation = context?.operation;
  if (operation === 'EVENT_SUBSCRIBE') {
    if (
      context.channelNamespaceName !== 'chat' ||
      typeof context.channel !== 'string' ||
      !channelPattern.test(context.channel)
    )
      return rejected;
  } else if (
    operation !== 'EVENT_CONNECT' ||
    context.channel != null ||
    context.channelNamespaceName != null
  ) {
    return rejected;
  }

  try {
    // Keep the session, signing key and all token verification on the chat backend.
    const callback = new URL(process.env.SESSION_CHECK_URL);
    if (
      callback.protocol !== 'https:' ||
      callback.username ||
      callback.password ||
      callback.search ||
      callback.hash ||
      callback.pathname !== '/api/chat/realtime/internal/session'
    )
      return rejected;

    const secret = process.env.SESSION_CHECK_SECRET;
    if (!secret || !/^[A-Za-z0-9_-]{43}$/.test(secret)) return rejected;
    const response = await fetch(callback, {
      method: 'POST',
      headers: {
        authorization: `Bearer ${secret}`,
        'content-type': 'application/json',
      },
      body: JSON.stringify({ token }),
      redirect: 'error',
      signal: AbortSignal.timeout(2500),
    });
    if (response.status === 401) return rejected;
    if (!response.ok) {
      console.warn('chat_session_check_unavailable');
      return rejected;
    }
    const identity = await response.json();
    const userId = identity?.userId;
    if (typeof userId !== 'string' || !userIdPattern.test(userId)) return rejected;
    if (operation === 'EVENT_SUBSCRIBE' && context.channel !== `/chat/${userId}`)
      return rejected;
    return { isAuthorized: true, ttlOverride: 0 };
  } catch {
    // Deliberately avoid logging headers, tokens, request/response bodies or event metadata.
    console.warn('chat_session_check_unavailable');
    return rejected;
  }
};
