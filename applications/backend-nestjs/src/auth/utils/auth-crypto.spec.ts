import { describe, expect, it } from 'vitest';
import {
  hashPassword,
  newToken,
  tokenHash,
  validToken,
  verifyPassword,
} from './auth-crypto.js';

describe('authentication secrets', () => {
  it('salts password hashes and checks credentials without accepting a missing hash', async () => {
    const first = await hashPassword('correct-password');
    const second = await hashPassword('correct-password');

    expect(first).not.toBe(second);
    expect(await verifyPassword('correct-password', first)).toBe(true);
    expect(await verifyPassword('incorrect-password', first)).toBe(false);
    expect(await verifyPassword('correct-password', undefined)).toBe(false);
  });

  it('generates opaque, hashable session tokens', () => {
    const token = newToken();
    expect(validToken(token)).toBe(true);
    expect(validToken(token + 'x')).toBe(false);
    expect(tokenHash(token)).toMatch(/^[a-f0-9]{64}$/);
    expect(tokenHash(token)).not.toBe(tokenHash(newToken()));
  });
});
