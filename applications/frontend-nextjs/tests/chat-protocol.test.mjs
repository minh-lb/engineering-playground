import assert from "node:assert/strict";
import test from "node:test";

import { appSyncProtocols, invalidationIds, parseSocketFrame, subscribeFrame } from "../src/modules/chat/appsync-protocol.ts";
import { isRead, orderedHistory } from "../src/modules/chat/chat-history.ts";

test("AppSync Events handshake and subscribe use the HTTP host and account channel", () => {
  const ticket = {
    mode: "appsync",
    endpoint: "wss://example.appsync-realtime-api.us-east-1.amazonaws.com/event/realtime",
    host: "example.appsync-api.us-east-1.amazonaws.com",
    token: "fixture-token",
    expiresAt: "2026-12-07T10:00:00.000Z",
    channel: "/chat/7c726912-d285-44bf-a03e-432a5f87ba35",
  };
  const [protocol, header] = appSyncProtocols(ticket);
  assert.equal(protocol, "aws-appsync-event-ws");
  assert.match(header, /^header-[A-Za-z0-9_-]+$/);
  const decoded = JSON.parse(Buffer.from(header.slice("header-".length), "base64url").toString());
  assert.deepEqual(decoded, { host: ticket.host, Authorization: "fixture-token" });
  assert.deepEqual(subscribeFrame(ticket, "subscribe-id"), {
    type: "subscribe", id: "subscribe-id", channel: ticket.channel, authorization: decoded,
  });
});

test("the AppSync data frame extracts IDs from JSON-string batches and ignores malformed input", () => {
  const frame = parseSocketFrame(JSON.stringify({
    type: "data", id: "subscription",
    event: [JSON.stringify({ eventId: "first" }), "broken {", JSON.stringify({ eventId: "second" }), '{"content":"ignored"}'],
  }));
  assert.deepEqual(invalidationIds(frame.event), ["first", "second"]);
  assert.deepEqual(invalidationIds({ eventId: "not-a-batch" }), []);
  assert.equal(parseSocketFrame("[]"), undefined);
  assert.equal(parseSocketFrame("{"), undefined);
});

test("overlapping history pages de-duplicate message IDs and preserve exact BIGINT sequence order", () => {
  const first = { id: "first", sequence: "9007199254740992" };
  const second = { id: "second", sequence: "9007199254740993" };
  const latest = { id: "latest", sequence: "9223372036854775807" };
  const pages = [{ items: [latest, second] }, { items: [second, first] }];
  assert.deepEqual(orderedHistory(pages), [first, second, latest]);
  assert.equal(isRead(first, first.sequence), true);
  assert.equal(isRead(second, first.sequence), false);
  assert.equal(isRead(latest, null), false);
});
