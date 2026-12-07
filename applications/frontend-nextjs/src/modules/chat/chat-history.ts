import type { ChatMessage, ChatMessagePage } from "../../lib/api/generated/types.gen";

export function compareMessageSequence(left: string, right: string) {
  const a = BigInt(left);
  const b = BigInt(right);
  return a === b ? 0 : a > b ? 1 : -1;
}

// Page windows may overlap as messages arrive. Use stable IDs, not array indexes or timestamps.
export function orderedHistory(pages: ChatMessagePage[]): ChatMessage[] {
  const messages = new Map<string, ChatMessage>();
  for (const page of pages) for (const message of page.items) {
    if (!messages.has(message.id)) messages.set(message.id, message);
  }
  return [...messages.values()].sort((a, b) => compareMessageSequence(a.sequence, b.sequence));
}

export function isRead(message: ChatMessage, readThrough: string | null) {
  return readThrough !== null && compareMessageSequence(message.sequence, readThrough) <= 0;
}
