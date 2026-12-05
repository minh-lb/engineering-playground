import { afterEach, describe, expect, it, vi } from 'vitest';
import { AuthRateLimiter } from './auth-rate-limiter.js';

describe('authentication rate limiting', () => {
  afterEach(() => vi.useRealTimers());

  it('limits address/identity buckets independently and resets the window', () => {
    vi.useFakeTimers();
    const limiter = new AuthRateLimiter();
    limiter.check(['first', 2]);
    limiter.check(['first', 2]);
    expect(() => limiter.check(['first', 2])).toThrow('Too many requests');
    expect(() => limiter.check(['second', 2])).not.toThrow();
    vi.advanceTimersByTime(60_001);
    expect(() => limiter.check(['first', 2])).not.toThrow();
  });

  it('does not charge the shared budget when the identity limit rejects a request', () => {
    const limiter = new AuthRateLimiter();
    limiter.check(['shared', 2], ['first', 1]);
    expect(() => limiter.check(['shared', 2], ['first', 1])).toThrow(
      'Too many requests',
    );
    expect(() => limiter.check(['shared', 2], ['second', 1])).not.toThrow();
  });

  it('does not charge an identity when the shared budget rejects a request', () => {
    const limiter = new AuthRateLimiter();
    limiter.check(['shared', 1]);
    expect(() => limiter.check(['first', 1], ['shared', 1])).toThrow(
      'Too many requests',
    );
    expect(() => limiter.check(['first', 1])).not.toThrow();
  });
});
