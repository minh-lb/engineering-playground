import "client-only";

import { browserApiOptions } from "@/lib/api/browser-client";
import {
  addChatMembers, createChatConversation, getChatConversation, issueChatRealtimeToken, listChatConversations,
  listChatMembers, listChatMessages, markChatRead, removeChatMember, renameChatConversation, searchChatUsers,
  sendChatMessage, transferChatOwnership,
} from "@/lib/api/generated/sdk.gen";
import type { ChatConversationInput } from "@/lib/api/generated/types.gen";
import type { Locale } from "@/lib/i18n/locale";

export type {
  ChatConversation as Conversation, ChatUser as PublicUser, ChatMember as Member, ChatMessage as Message,
} from "@/lib/api/generated/types.gen";

export class ChatRequestError extends Error {
  constructor(readonly status: number, readonly detail?: string) {
    super(detail ?? `Chat request failed: ${status}`);
  }
}

export function lostChatAccess(error: unknown) {
  return error instanceof ChatRequestError && [401, 403, 404].includes(error.status);
}

function assertOk(result: { response?: Response; error?: unknown }) {
  if (result.response?.ok) return;
  const { response, error } = result;
  if (response?.status === 401) window.location.replace("/login");
  const detail = error && typeof error === "object" && "message" in error && typeof error.message === "string"
    ? error.message : undefined;
  throw new ChatRequestError(response?.status ?? 0, detail);
}

function unwrap<T>(result: { data?: T; response?: Response; error?: unknown }): T {
  assertOk(result);
  if (result.data === undefined) throw new ChatRequestError(0);
  return result.data;
}

export type ChatApi = ReturnType<typeof chatApi>;

export function chatApi(locale: Locale) {
  const options = (signal?: AbortSignal) => ({ ...browserApiOptions(locale, signal), cache: "no-store" as const });
  return {
    users: async (q: string, page: number, signal: AbortSignal) =>
      unwrap(await searchChatUsers({ ...options(signal), query: { q, page, pageSize: 20 } })),
    inbox: async (page: number, signal: AbortSignal) =>
      unwrap(await listChatConversations({ ...options(signal), query: { page, pageSize: 30 } })),
    create: async (body: ChatConversationInput) => unwrap(await createChatConversation({ ...options(), body })),
    detail: async (id: string, signal: AbortSignal) => unwrap(await getChatConversation({ ...options(signal), path: { id } })),
    rename: async (id: string, name: string) => unwrap(await renameChatConversation({ ...options(), path: { id }, body: { name } })),
    members: async (id: string, signal: AbortSignal) => unwrap(await listChatMembers({ ...options(signal), path: { id } })),
    add: async (id: string, userIds: string[]) => unwrap(await addChatMembers({ ...options(), path: { id }, body: { userIds } })),
    remove: async (id: string, userId: string) => assertOk(await removeChatMember({ ...options(), path: { id, userId } })),
    transfer: async (id: string, userId: string) => unwrap(await transferChatOwnership({ ...options(), path: { id }, body: { userId } })),
    messages: async (id: string, before: string | null, signal: AbortSignal) =>
      unwrap(await listChatMessages({ ...options(signal), path: { id }, query: { before: before ?? undefined, limit: 30 } })),
    send: async (id: string, content: string, clientMessageId: string) =>
      unwrap(await sendChatMessage({ ...options(), path: { id }, body: { content, clientMessageId } })),
    read: async (id: string, messageId: string) =>
      unwrap(await markChatRead({ ...options(), path: { id }, body: { messageId } })),
    ticket: async (signal: AbortSignal) => unwrap(await issueChatRealtimeToken({ ...options(signal) })),
  };
}
