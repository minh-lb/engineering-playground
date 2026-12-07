"use client";

import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Alert, Badge, Button, Empty, Flex, Spin, Tag, Typography } from "antd";
import { useCallback, useEffect, useMemo, useState } from "react";

import type { ChatConversationPage } from "@/lib/api/generated/types.gen";
import { logoutSignal } from "@/modules/auth/utils/session-lifecycle";
import { useLocale } from "@/providers/locale-provider";
import { chatApi, lostChatAccess, type Conversation } from "./chat-api";
import { ChatCreate } from "./chat-create";
import { chatKeys } from "./chat-keys";
import { chatText } from "./chat-text";
import { ChatThread, conversationTitle } from "./chat-thread";
import { useChatRealtime } from "./use-chat-realtime";
import styles from "./chat.module.css";

export function ChatView({ userId }: { userId: string }) {
  const locale = useLocale();
  const client = useQueryClient();
  const api = useMemo(() => chatApi(locale), [locale]);
  const keys = useMemo(() => chatKeys(userId), [userId]);
  const t = chatText[locale];
  const [page, setPage] = useState(1);
  const [activeId, setActiveId] = useState<string>();
  const [rejectedId, setRejectedId] = useState<string>();
  const [deniedVersions, setDeniedVersions] = useState<Record<string, number>>({});
  const [createType, setCreateType] = useState<"DIRECT" | "GROUP">();
  const [signedOut, setSignedOut] = useState(false);
  const reconcile = useCallback(() => {
    void client.invalidateQueries({
      queryKey: keys.all,
      // History is immutable. The thread refreshes its cursor window only
      // when the authorized detail response points to a newer message.
      predicate: ({ queryKey }) => queryKey[2] !== "users" && queryKey[4] !== "messages",
    }, { cancelRefetch: false });
  }, [client, keys]);
  const status = useChatRealtime(api.ticket, reconcile, userId, !signedOut);

  const inbox = useQuery({
    queryKey: [...keys.inbox, page],
    queryFn: ({ signal }) => api.inbox(page, signal),
    enabled: !signedOut,
    retry: false,
  });
  useEffect(() => {
    function clear() {
      setSignedOut(true);
      client.removeQueries({ queryKey: keys.all });
    }
    function onStorage(event: StorageEvent) {
      if (event.key !== logoutSignal) return;
      clear();
      window.location.replace("/login");
    }
    window.addEventListener(logoutSignal, clear);
    window.addEventListener("storage", onStorage);
    return () => {
      window.removeEventListener(logoutSignal, clear);
      window.removeEventListener("storage", onStorage);
    };
  }, [client, keys]);

  const onAccessLost = useCallback((id: string) => {
    const detail = client.getQueryData<Conversation>(keys.detail(id));
    const row = client.getQueriesData<ChatConversationPage>({ queryKey: keys.inbox })
      .flatMap(([, data]) => data?.items ?? []).find((conversation) => conversation.id === id);
    const version = detail?.membershipVersion ?? row?.membershipVersion;
    setActiveId((current) => current === id ? undefined : current);
    setRejectedId(id);
    if (version !== undefined) setDeniedVersions((old) => ({ ...old, [id]: version }));
    reconcile();
  }, [client, keys, reconcile]);

  useEffect(() => {
    if (rejectedId) client.removeQueries({ queryKey: keys.detail(rejectedId) });
  }, [client, keys, rejectedId]);

  if (signedOut || lostChatAccess(inbox.error)) return null;
  const rows = inbox.data?.items.filter((row) => row.membershipVersion !== deniedVersions[row.id]) ?? [];
  const lastPage = inbox.data ? Math.max(1, Math.ceil(inbox.data.total / inbox.data.pageSize)) : undefined;
  return (
    <div className={styles.scope}>
      <Flex align="center" gap="small" wrap className="chat-heading">
        <Typography.Title level={2}>{t.title}</Typography.Title>
        <Button data-testid="chat-create-direct" onClick={() => setCreateType("DIRECT")}>{t.newDirect}</Button>
        <Button data-testid="chat-create-group" type="primary" onClick={() => setCreateType("GROUP")}>{t.newGroup}</Button>
      </Flex>
      {status === "retrying" && <Alert type="info" title={t.syncing} />}
      <div className="chat-columns">
        <aside aria-label={t.conversations} className="chat-inbox">
          <Typography.Title level={3}>{t.conversations}</Typography.Title>
          {inbox.isPending ? <div className="chat-state"><Spin /></div> : inbox.isError ? (
            <Alert title={t.loadError} type="error" action={<Button onClick={() => void inbox.refetch()}>{t.retry}</Button>} />
          ) : rows.length === 0 && (
            <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description={t.noConversations} />
          )}
          {!inbox.isError && <ul className="chat-inbox-rows">
            {rows.map((row) => (
              <li key={row.id}>
                <button type="button" className="chat-inbox-row" aria-pressed={activeId === row.id}
                  data-testid={`chat-conversation-${row.id}`} onClick={() => { setRejectedId(undefined); setActiveId(row.id); }}>
                  <span className="chat-inbox-line">
                    <strong>{conversationTitle(row, t)}</strong>
                    <Tag>{row.type === "GROUP" ? t.group : t.direct}</Tag>
                    {row.unreadCount > 0 && (
                      <span data-testid={`chat-unread-${row.id}`} aria-label={`${t.unread}: ${row.unreadCount}`}>
                        <Badge count={row.unreadCount} overflowCount={99} />
                      </span>
                    )}
                  </span>
                  {row.lastMessage && <span className="chat-preview">{row.lastMessage.content}</span>}
                </button>
              </li>
            ))}
          </ul>}
          {lastPage !== undefined && (lastPage > 1 || page > 1) && (
            <Flex wrap gap="small" className="chat-inbox-page">
              <Button disabled={page === 1} onClick={() => setPage(Math.max(1, Math.min(lastPage, page - 1)))}>{t.previousUsers}</Button>
              <span>{page} / {lastPage}</span>
              <Button disabled={page >= lastPage} onClick={() => setPage(page + 1)}>{t.nextUsers}</Button>
            </Flex>
          )}
        </aside>
        {activeId ? <ChatThread key={activeId} id={activeId} api={api} t={t} locale={locale} userId={userId}
          minimumVersion={rows.find((row) => row.id === activeId)?.membershipVersion} reconcile={reconcile} onAccessLost={onAccessLost} />
          : rejectedId ? <Alert title={t.noAccess} type="warning" />
            : <Empty description={t.selectConversation} />}
      </div>
      {createType && <ChatCreate api={api} type={createType} t={t} userId={userId}
        onClose={() => setCreateType(undefined)} onCreated={(conversation) => {
          setCreateType(undefined);
          setRejectedId(undefined);
          setPage(1);
          setActiveId(conversation.id);
          reconcile();
        }} />}
    </div>
  );
}
