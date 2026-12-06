import { describe, expect, it } from 'vitest';
import { acceptLanguage } from './accept-language.js';

describe('Accept-Language negotiation', () => {
  it.each([
    [undefined, 'vi'],
    ['fr-CA', 'vi'],
    ['fr,en-US;q=0.8,vi;q=0.2', 'en'],
    ['en;q=0.5,vi-VN;q=0.9', 'vi'],
    ['VI-vn;q=0.8,EN;q=0.8', 'vi'],
    ['en-US;q=0.8,vi;q=0.8', 'en'],
    ['en;q=0,*;q=1', 'vi'],
    ['en;q=0.8,*;q=1', 'vi'],
    ['en;q=invalid', 'vi'],
  ] as const)('maps %s to %s', (header, expected) => {
    expect(acceptLanguage(header)).toBe(expected);
  });
});
