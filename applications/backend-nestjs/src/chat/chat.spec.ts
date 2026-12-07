import { describe, expect, it } from 'vitest';
import { auditPolicy } from '../audit/audit-policy.js';
import { ChatRateLimit } from './chat-access.js';
import { eligible } from './chat-outbox.service.js';
import { chatBody, chatText, cursor, userIds } from './chat-types.js';

describe('chat input and privacy rules', () => {
  it('uses strict cursor integers without floating-point rounding', () => {
    expect(cursor('9223372036854775807')).toBe('9223372036854775807');
    for (const input of [
      '0',
      '-1',
      '01',
      '1e2',
      '9223372036854775808',
      ['1', '2'],
    ])
      expect(() => cursor(input)).toThrow('CHAT_INVALID_INPUT');
  });

  it('validates content and rejects duplicate members and extra identity fields', () => {
    expect(chatText('  Hello 🌏  ', 2000)).toBe('Hello 🌏');
    expect(() => chatText('  ', 2000)).toThrow('CHAT_INVALID_INPUT');
    expect(() => chatText('a'.repeat(2001), 2000)).toThrow(
      'CHAT_INVALID_INPUT',
    );
    const id = 'bcbbd0d3-9a20-4b82-831b-cd0b69bb28f8';
    expect(() => userIds([id, id.toUpperCase()], 20)).toThrow(
      'CHAT_INVALID_INPUT',
    );
    expect(() =>
      chatBody({ senderId: id, content: 'hello' }, 'content'),
    ).toThrow('CHAT_INVALID_INPUT');
  });

  it('limits each sender independently and permits a new window', () => {
    const limiter = new ChatRateLimit();
    for (let i = 0; i < 60; i++) limiter.consume('sender', 'send', 0);
    expect(() => limiter.consume('sender', 'send', 1)).toThrow(
      'CHAT_RATE_LIMITED',
    );
    expect(() => limiter.consume('recipient', 'send', 1)).not.toThrow();
    expect(() => limiter.consume('sender', 'send', 60_000)).not.toThrow();
  });

  it('dispatches only current membership notifications and private revocations', () => {
    const current = { active: true, version: 2, floor: '10', closed: false };
    expect(
      eligible({ version: 1, inactive: false, sequence: '11' }, current),
    ).toBe(false);
    expect(
      eligible({ version: 2, inactive: false, sequence: '10' }, current),
    ).toBe(false);
    expect(
      eligible({ version: 2, inactive: true, sequence: null }, current),
    ).toBe(false);
    expect(
      eligible({ version: 2, inactive: false, sequence: '11' }, current),
    ).toBe(true);
    const departed = { ...current, active: false, closed: true };
    expect(
      eligible({ version: 2, inactive: false, sequence: '11' }, departed),
    ).toBe(false);
    expect(
      eligible({ version: 2, inactive: true, sequence: null }, departed),
    ).toBe(true);
  });

  it('does not capture chat writes or token operations in the general audit trail', () => {
    for (const path of [
      '/api/chat/conversations/:id/messages',
      '/api/chat/realtime/token',
      '/api/chat/realtime/internal/session',
    ])
      expect(auditPolicy('POST', path)).toEqual({ kind: 'skip' });
    expect(auditPolicy('POST', '/api/chat/future')).toEqual({
      kind: 'unclassified',
    });
  });
});
