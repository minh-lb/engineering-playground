import { HttpException } from '@nestjs/common';

export const authErrors = {
  INVALID_ORIGIN: {
    status: 403,
    vi: 'Nguồn yêu cầu không hợp lệ.',
    en: 'Invalid request origin.',
  },
  INVALID_CREDENTIALS: {
    status: 401,
    vi: 'Email hoặc mật khẩu không đúng.',
    en: 'Invalid email or password.',
  },
  INVALID_LOGIN_INPUT: {
    status: 400,
    vi: 'Nhập email và mật khẩu hợp lệ.',
    en: 'Enter a valid email and password.',
  },
  INVALID_REQUEST: {
    status: 400,
    vi: 'Yêu cầu không hợp lệ.',
    en: 'Invalid request.',
  },
  UNAUTHENTICATED: {
    status: 401,
    vi: 'Vui lòng đăng nhập lại.',
    en: 'Please sign in again.',
  },
  INVALID_LOCALE: {
    status: 400,
    vi: 'Ngôn ngữ không hợp lệ.',
    en: 'Unsupported language.',
  },
  AUTH_UNAVAILABLE: {
    status: 503,
    vi: 'Không thể xác thực lúc này. Vui lòng thử lại.',
    en: 'Authentication is unavailable. Please try again.',
  },
  TOO_MANY_REQUESTS: {
    status: 429,
    vi: 'Bạn đã gửi quá nhiều yêu cầu. Vui lòng thử lại sau.',
    en: 'Too many requests. Please try again later.',
  },
} as const;

export type AuthErrorCode = keyof typeof authErrors;

export class AuthError extends HttpException {
  constructor(readonly code: AuthErrorCode) {
    super(authErrors[code].en, authErrors[code].status);
  }
}
