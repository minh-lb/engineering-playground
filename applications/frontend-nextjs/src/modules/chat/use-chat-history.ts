"use client";

import { useInfiniteQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useEffect, useMemo, useRef, useState } from "react";

import { lostChatAccess, type ChatApi, type Conversation } from "./chat-api";
import { compareMessageSequence, orderedHistory } from "./chat-history";
import { chatKeys } from "./chat-keys";

type MessageAttempt = { content: string; clientMessageId: string };

export function useChatHistory({
  api, userId, conversation, reconcile, detailRevision, onAccessLost,
}: {
  api: ChatApi;
  userId: string;
  conversation: Conversation;
  detailRevision: number;
  reconcile: () => void;
  onAccessLost: () => void;
}) {
  const client = useQueryClient();
  const { id, membershipVersion } = conversation;
  const baseKey = useMemo(() => chatKeys(userId).detail(id), [id, userId]);
  const queryKey = [...baseKey, "messages", membershipVersion] as const;
  const history = useInfiniteQuery({
    queryKey,
    queryFn: ({ pageParam, signal }) => api.messages(id, pageParam, signal),
    initialPageParam: null as string | null,
    getNextPageParam: (page) => page.nextCursor,
    // Once fetched, history only changes by append (or a new membership key).
    staleTime: Infinity,
    retry: false,
  });
  const messages = useMemo(() => orderedHistory(history.data?.pages ?? []), [history.data]);
  const expectedTail = conversation.lastMessage;
  const knownTail = messages.at(-1);
  const lastRefresh = useRef<{ id: string; since: number } | undefined>(undefined);
  const { isFetching, refetch } = history;
  useEffect(() => {
    if (!expectedTail || isFetching) return;
    if (knownTail && compareMessageSequence(knownTail.sequence, expectedTail.sequence) >= 0) return;
    // A failed history request must not suppress recovery for this same tail.
    // A successful detail refresh is the next retry signal, paced to avoid loops.
    if (lastRefresh.current?.id === expectedTail.id && detailRevision - lastRefresh.current.since < 2_500) return;
    lastRefresh.current = { id: expectedTail.id, since: detailRevision };
    void refetch();
  }, [expectedTail, knownTail, isFetching, refetch, detailRevision]);

  useEffect(() => {
    // Don't retain messages from a previous membership even if no forbidden
    // response was observed (the user may have been removed and re-added offline).
    client.removeQueries({
      queryKey: [...baseKey, "messages"],
      predicate: (query) => query.queryKey.at(-1) !== membershipVersion,
    });
  }, [baseKey, client, membershipVersion]);


  const alive = useRef(false);
  useEffect(() => {
    alive.current = true;
    return () => { alive.current = false; };
  }, []);

  const [pending, setPending] = useState<MessageAttempt>();
  const attemptId = useRef<string | null>(null);
  const send = useMutation({
    networkMode: "always",
    mutationFn: ({ content, clientMessageId }: MessageAttempt) => api.send(id, content, clientMessageId),
    onSuccess: () => {
      if (!alive.current) return;
      attemptId.current = null;
      reconcile();
    },
    onError: (error) => {
      if (alive.current && lostChatAccess(error)) onAccessLost();
    },
  });
  const denied = lostChatAccess(history.error) || lostChatAccess(send.error);
  useEffect(() => {
    if (denied) onAccessLost();
  }, [denied, onAccessLost]);

  // A timed-out response may have followed a committed request. Treat it as
  // sent if the same client ID is already present in the authoritative history.
  const savedAttempt = pending && messages.some((message) =>
    message.sender.id === userId && message.clientMessageId === pending.clientMessageId);
  function sendNew(raw: string) {
    const content = raw.trim();
    if (!content || content.length > 2_000 || send.isPending || (attemptId.current && !savedAttempt)) return false;
    const attempt = { content, clientMessageId: crypto.randomUUID() };
    attemptId.current = attempt.clientMessageId;
    setPending(attempt);
    send.mutate(attempt);
    return true;
  }

  function discard() {
    attemptId.current = null;
    setPending(undefined);
    send.reset();
  }

  return { history, messages, pending: savedAttempt ? undefined : pending, send, sendNew, discard, denied };
}

export function useMarkChatRead(
  api: ChatApi, conversation: Conversation, newest: { id: string; sequence: string } | undefined,
  visible: boolean, confirmTail: () => boolean, reconcile: () => void, onAccessLost: () => void,
) {
  const lastAttempt = useRef<{ id: string; at: number } | undefined>(undefined);
  const { id, lastReadSequence, unreadCount } = conversation;
  const { mutate, isPending } = useMutation({
    networkMode: "always",
    mutationFn: (messageId: string) => api.read(id, messageId),
    onSuccess: reconcile,
    onError: (error) => { if (lostChatAccess(error)) onAccessLost(); },
  });

  useEffect(() => {
    if (!visible || !newest || !unreadCount || isPending ||
        compareMessageSequence(newest.sequence, lastReadSequence) <= 0) return;
    const mark = () => {
      if (!confirmTail()) return;
      lastAttempt.current = { id: newest.id, at: Date.now() };
      mutate(newest.id);
    };
    const delay = lastAttempt.current?.id === newest.id ? 4_000 - (Date.now() - lastAttempt.current.at) : 0;
    if (delay <= 0) return mark();
    const timer = setTimeout(mark, delay);
    return () => clearTimeout(timer);
  }, [lastReadSequence, visible, newest, unreadCount, isPending, mutate, confirmTail]);
}
