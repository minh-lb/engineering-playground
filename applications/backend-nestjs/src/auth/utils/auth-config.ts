import { AuthError } from './auth-error.js';
import { isLocale } from '../../i18n/locale.js';
import type { Locale } from '../../i18n/locale.js';
import type { LoginCredentials } from '../dtos/auth.dto.js';

export function appOrigin(): string {
  const url = new URL(process.env.APP_ORIGIN ?? 'http://localhost:3000');
  if (
    !['https:', 'http:'].includes(url.protocol) ||
    url.href !== `${url.origin}/`
  ) {
    throw new Error('APP_ORIGIN must be an HTTP(S) origin');
  }
  if (
    url.protocol === 'http:' &&
    (process.env.NODE_ENV === 'production' ||
      !['localhost', '127.0.0.1', '[::1]'].includes(url.hostname))
  ) {
    throw new Error('APP_ORIGIN must use HTTPS outside loopback development');
  }
  return url.origin;
}

export function requireOrigin(origin: string | undefined): void {
  if (!origin || origin !== appOrigin()) throw new AuthError('INVALID_ORIGIN');
}

export function normalizeEmail(value: unknown): string | undefined {
  if (typeof value !== 'string') return undefined;
  const email = value.trim().toLowerCase();
  return email.length <= 254 && /^[^\s@]+@[^\s@.]+(?:\.[^\s@.]+)+$/.test(email)
    ? email
    : undefined;
}

export function validPassword(value: unknown): value is string {
  return (
    typeof value === 'string' &&
    value.length > 0 &&
    Buffer.byteLength(value) <= 128
  );
}

export function credentials(body: unknown): LoginCredentials {
  if (
    !body ||
    typeof body !== 'object' ||
    !('email' in body) ||
    !('password' in body)
  ) {
    throw new AuthError('INVALID_LOGIN_INPUT');
  }
  const email = normalizeEmail(body.email);
  if (!email || !validPassword(body.password)) {
    throw new AuthError('INVALID_LOGIN_INPUT');
  }
  return { email, password: body.password };
}

export function requestedLocale(body: unknown): Locale {
  if (
    !body ||
    typeof body !== 'object' ||
    Array.isArray(body) ||
    Object.keys(body).length !== 1 ||
    !('locale' in body) ||
    !isLocale(body.locale)
  )
    throw new AuthError('INVALID_LOCALE');

  return body.locale;
}
