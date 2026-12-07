import { HttpException } from '@nestjs/common';
import { normalizeUuid } from '../common/uuid.js';

export const chatErrors = {
  INVALID_ORIGIN: [
    403,
    'Nguồn gửi yêu cầu không hợp lệ.',
    'Invalid request origin.',
  ],
  UNAUTHENTICATED: [401, 'Bạn cần đăng nhập.', 'Please sign in.'],
  CHAT_INVALID_INPUT: [
    400,
    'Dữ liệu chat không hợp lệ.',
    'Invalid chat input.',
  ],
  CHAT_NOT_FOUND: [
    404,
    'Không tìm thấy cuộc trò chuyện hoặc tin nhắn.',
    'Conversation or message not found.',
  ],
  CHAT_OWNER_REQUIRED: [
    403,
    'Chỉ chủ nhóm mới được thực hiện thao tác này.',
    'Only the group owner can do this.',
  ],
  CHAT_GROUP_ONLY: [
    409,
    'Thao tác này chỉ áp dụng cho nhóm.',
    'This operation is only available for groups.',
  ],
  CHAT_TRANSFER_REQUIRED: [
    409,
    'Hãy chuyển quyền sở hữu trước khi rời nhóm.',
    'Transfer ownership before leaving the group.',
  ],
  CHAT_GROUP_LIMIT: [
    409,
    'Nhóm đã vượt quá số thành viên cho phép.',
    'The group exceeds its member limit.',
  ],
  CHAT_IDEMPOTENCY_CONFLICT: [
    409,
    'Mã gửi lại đã được dùng cho một tin nhắn khác.',
    'The retry key was already used for another message.',
  ],
  CHAT_RATE_LIMITED: [
    429,
    'Bạn thao tác quá nhanh. Hãy thử lại sau.',
    'Too many chat requests. Try again shortly.',
  ],
  CHAT_UNAVAILABLE: [
    503,
    'Chat tạm thời không khả dụng.',
    'Chat is temporarily unavailable.',
  ],
} as const;

export class ChatError extends HttpException {
  constructor(readonly code: keyof typeof chatErrors) {
    super(code, chatErrors[code][0]);
  }
}

export type ChatType = 'DIRECT' | 'GROUP';
export type Role = 'OWNER' | 'MEMBER';
export type PublicUser = { id: string; displayName: string };
export type Member = PublicUser & {
  role: Role;
  joinedAt: string;
  lastReadSequence: string;
};
export type Message = {
  id: string;
  conversationId: string;
  sender: PublicUser;
  clientMessageId: string;
  sequence: string;
  content: string;
  createdAt: string;
};
export type Conversation = {
  id: string;
  type: ChatType;
  name: string | null;
  peer: PublicUser | null;
  role: Role;
  memberCount: number;
  membershipVersion: number;
  unreadCount: number;
  lastMessage: Message | null;
  lastReadSequence: string;
  readThroughSequence: string | null;
  createdAt: string;
  updatedAt: string;
};
export type EventType =
  | 'message.created'
  | 'conversation.created'
  | 'conversation.updated'
  | 'conversation.read'
  | 'member.added'
  | 'member.removed'
  | 'member.role_changed';

export function invalid(): never {
  throw new ChatError('CHAT_INVALID_INPUT');
}

export function chatId(value: unknown): string {
  return normalizeUuid(value) ?? invalid();
}

export function chatBody(
  value: unknown,
  ...keys: string[]
): Record<string, unknown> {
  if (!value || typeof value !== 'object' || Array.isArray(value)) invalid();
  const body = value as Record<string, unknown>;
  if (Object.keys(body).some((key) => !keys.includes(key))) invalid();
  return body;
}

export function chatText(value: unknown, max: number): string {
  if (typeof value !== 'string' || value.length > max || value.includes('\0'))
    invalid();
  return value.trim() || invalid();
}

export function userIds(value: unknown, limit: number): string[] {
  if (!Array.isArray(value) || value.length === 0 || value.length > limit)
    invalid();
  const ids = value.map(chatId);
  if (new Set(ids).size !== ids.length) invalid();
  return ids;
}

export function chatInt(value: unknown, fallback: number, max: number): number {
  if (value === undefined) return fallback;
  if (typeof value !== 'string' || !/^[1-9]\d{0,6}$/.test(value)) invalid();
  const result = Number(value);
  if (result > max) invalid();
  return result;
}

export function cursor(value: unknown): string | null {
  if (value === undefined) return null;
  if (
    typeof value !== 'string' ||
    !/^[1-9]\d{0,18}$/.test(value) ||
    BigInt(value) > 9223372036854775807n
  )
    invalid();
  return value;
}
