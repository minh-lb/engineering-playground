"use client";

import { useQuery } from "@tanstack/react-query";
import { Alert, Button, Empty, Flex, Input, Spin, Tag, Typography } from "antd";
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";

import type { Locale } from "@/lib/i18n/locale";
import { lostChatAccess, type ChatApi, type Conversation } from "./chat-api";
import { isRead } from "./chat-history";
import { chatKeys } from "./chat-keys";
import { ChatMembers } from "./chat-members";
import type { ChatText } from "./chat-text";
import { useChatHistory, useMarkChatRead } from "./use-chat-history";

type AccessProps = {
  api: ChatApi;
  userId: string;
  t: ChatText;
  locale: Locale;
  reconcile: () => void;
  onAccessLost: (id: string) => void;
};

export function conversationTitle(conversation: Conversation, t: ChatText) {
  return conversation.name ?? conversation.peer?.displayName ?? (conversation.type === "GROUP" ? t.group : t.direct);
}

function dateLabel(value: string, locale: Locale) {
  return new Intl.DateTimeFormat(locale, { dateStyle: "short", timeStyle: "short" }).format(new Date(value));
}

export function ChatThread({ id, minimumVersion, ...props }: AccessProps & { id: string; minimumVersion?: number }) {
  const { api, userId, t, onAccessLost } = props;
  const details = useQuery({
    queryKey: chatKeys(userId).detail(id),
    queryFn: ({ signal }) => api.detail(id, signal),
    retry: false,
  });
  const onDenied = useCallback(() => onAccessLost(id), [id, onAccessLost]);
  const denied = lostChatAccess(details.error);
  useEffect(() => {
    if (denied) onDenied();
  }, [denied, onDenied]);

  if (details.isPending) return <div className="chat-state"><Spin /></div>;
  if (denied) return <Alert title={t.noAccess} type="warning" />;
  if (details.isError || !details.data) return (
    <Alert title={t.loadError} type="error" action={<Button onClick={() => void details.refetch()}>{t.retry}</Button>} />
  );
  const { membershipVersion } = details.data;
  // The inbox can see a rejoin first while the detail request is still in flight.
  if (minimumVersion !== undefined && membershipVersion < minimumVersion) return <div className="chat-state"><Spin /></div>;
  return <ConversationContent key={`${id}:${membershipVersion}`} {...props} conversation={details.data}
    detailRevision={details.dataUpdatedAt} onDenied={onDenied} />;
}

function ConversationContent({
  conversation, t, api, userId, locale, reconcile, onDenied, detailRevision,
}: Omit<AccessProps, "onAccessLost"> & { conversation: Conversation; detailRevision: number; onDenied: () => void }) {
  const scroll = useRef<HTMLDivElement>(null);
  const tail = useRef<HTMLSpanElement>(null);
  const stickToTail = useRef(true);
  const preserveScroll = useRef<{ height: number; top: number } | undefined>(undefined);
  const [nearTail, setNearTail] = useState(false);
  const [visibleTab, setVisibleTab] = useState(true);
  const [membersOpen, setMembersOpen] = useState(false);
  const [draft, setDraft] = useState("");
  const { history, messages, pending, send, sendNew, denied, discard } = useChatHistory({
    api, userId, conversation, reconcile, detailRevision, onAccessLost: onDenied,
  });
  const newest = messages.at(-1);
  const confirmTail = useCallback(() => {
    if (document.visibilityState !== "visible") return false;
    const marker = tail.current?.getBoundingClientRect();
    const viewport = scroll.current?.getBoundingClientRect();
    return !!marker && !!viewport && marker.top < window.innerHeight && marker.bottom > 0 &&
      marker.top < viewport.bottom && marker.bottom > viewport.top;
  }, []);
  useMarkChatRead(api, conversation, newest, nearTail && visibleTab && !denied && !history.isError, confirmTail, reconcile, onDenied);

  useEffect(() => {
    const observer = new IntersectionObserver(([entry]) => setNearTail(entry.isIntersecting));
    if (tail.current) observer.observe(tail.current);
    const onVisibility = () => setVisibleTab(document.visibilityState === "visible");
    document.addEventListener("visibilitychange", onVisibility);
    onVisibility();
    return () => {
      observer.disconnect();
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, []);

  useLayoutEffect(() => {
    const element = scroll.current;
    if (!element) return;
    if (stickToTail.current) element.scrollTop = element.scrollHeight;
    else if (preserveScroll.current && !history.isFetchingNextPage) {
      const { height, top } = preserveScroll.current;
      element.scrollTop = Math.max(0, top + element.scrollHeight - height);
      preserveScroll.current = undefined;
    }
  }, [messages.length, newest?.id, pending, history.isFetchingNextPage]);

  const sendBlocked = send.isPending || (!!pending && !send.isSuccess);
  const group = conversation.type === "GROUP";
  if (denied) return <Alert title={t.noAccess} type="warning" />;
  return (
    <section className="chat-thread" aria-label={t.messages}>
      <Flex align="center" justify="space-between" wrap gap="small" className="chat-thread-header">
        <Typography.Title data-testid="chat-active-title" level={3}>{conversationTitle(conversation, t)}</Typography.Title>
        {group && <Button onClick={() => setMembersOpen(true)} data-testid="chat-members">{t.members}</Button>}
      </Flex>
      <div ref={scroll} className="chat-history" tabIndex={0} aria-label={t.messages} onScroll={() => {
        const element = scroll.current;
        if (element) stickToTail.current = element.scrollHeight - element.clientHeight - element.scrollTop < 36;
      }}>
        {history.isPending && <div className="chat-state"><Spin /></div>}
        {history.isError && (
          <Alert title={t.loadError} type="error" action={<Button onClick={() => void history.refetch()}>{t.retry}</Button>} />
        )}
        {history.hasNextPage && (
          <Button type="text" block data-testid="chat-load-older" loading={history.isFetchingNextPage} disabled={history.isFetching}
            onClick={() => {
              const element = scroll.current;
              if (element) preserveScroll.current = { height: element.scrollHeight, top: element.scrollTop };
              stickToTail.current = false;
              void history.fetchNextPage();
            }}>{t.older}</Button>
        )}
        {!history.isPending && !history.isError && messages.length === 0 && (
          <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description={t.emptyHistory} />
        )}
        <ol className="chat-messages">
          {messages.map((message) => {
            const own = message.sender.id === userId;
            return (
              <li key={message.id} className={own ? "chat-message chat-message-own" : "chat-message"}
                data-testid={`chat-message-${message.id}`}>
                <Flex wrap align="center" gap="small" className="chat-message-meta">
                  <strong>{own ? t.you : message.sender.displayName}</strong>
                  <time dateTime={message.createdAt}>{dateLabel(message.createdAt, locale)}</time>
                  {own && <Tag>{isRead(message, conversation.readThroughSequence) ? t.read : t.sent}</Tag>}
                </Flex>
                <div className="chat-message-body">{message.content}</div>
              </li>
            );
          })}
          {pending && (
            <li className="chat-message chat-message-own">
              <div className="chat-message-body">{pending.content}</div>
              {send.isError ? (
                <Flex align="center" wrap gap="small" role="alert">
                  {t.sendFailed}
                  <Button size="small" onClick={() => send.mutate(pending)} data-testid="chat-send-retry">{t.retry}</Button>
                  <Button size="small" onClick={discard}>{t.discard}</Button>
                </Flex>
              ) : <Tag>{send.isSuccess ? t.sent : t.sending}</Tag>}
            </li>
          )}
        </ol>
        <span ref={tail} aria-hidden="true" className="chat-tail" />
      </div>
      <form className="chat-composer" onSubmit={(event) => {
        event.preventDefault();
        if (sendBlocked) return;
        stickToTail.current = true;
        if (sendNew(draft)) setDraft("");
      }}>
        <Input.TextArea data-testid="chat-composer" aria-label={t.typeMessage} placeholder={t.typeMessage}
          maxLength={2_000} autoSize={{ minRows: 2, maxRows: 4 }} value={draft}
          onChange={(event) => setDraft(event.target.value)} />
        <Button data-testid="chat-send" type="primary" htmlType="submit" disabled={sendBlocked || !draft.trim()}>{t.send}</Button>
      </form>
      {group && membersOpen && <ChatMembers api={api} userId={userId} conversation={conversation} t={t}
        onClose={() => setMembersOpen(false)} reconcile={reconcile} onLeave={onDenied} />}
    </section>
  );
}
