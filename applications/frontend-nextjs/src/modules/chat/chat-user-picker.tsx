"use client";

import { useQuery } from "@tanstack/react-query";
import { Alert, Button, Checkbox, Empty, Flex, Input, Radio, Spin } from "antd";
import { useDeferredValue, useState } from "react";

import type { ChatApi, PublicUser } from "./chat-api";
import { chatKeys } from "./chat-keys";
import type { ChatText } from "./chat-text";

type Props = {
  api: ChatApi;
  accountId: string;
  t: ChatText;
  selected: PublicUser[];
  onSelect: (users: PublicUser[]) => void;
  exclude?: string[];
  single?: boolean;
  limit?: number;
};

export function ChatUserPicker({ api, accountId, t, selected, onSelect, exclude = [], single, limit = 100 }: Props) {
  const [search, setSearch] = useState({ text: "", page: 1 });
  const { text, page } = useDeferredValue(search);
  const q = text.trim();
  const users = useQuery({
    queryKey: chatKeys(accountId).users(q, page),
    queryFn: ({ signal }) => api.users(q, page, signal),
  });
  const items = users.data?.items.filter(({ id }) => id !== accountId && !exclude.includes(id)) ?? [];
  function toggle(user: PublicUser) {
    if (single) onSelect([user]);
    else if (selected.some(({ id }) => id === user.id)) onSelect(selected.filter(({ id }) => id !== user.id));
    else if (selected.length < limit) onSelect([...selected, user]);
  }

  return (
    <Flex vertical gap="small">
      <Input data-testid="chat-find-users" aria-label={t.findUsers} placeholder={t.findUsers} maxLength={100}
        value={search.text} onChange={(event) => setSearch({ text: event.target.value, page: 1 })} />
      {selected.length > 0 && <div className="chat-selected-users">{t.selectUsers}: {selected.map((user) => user.displayName).join(", ")}</div>}
      {users.isPending ? <Spin /> : users.isError ? <Alert title={t.loadError} type="error" /> :
        items.length === 0 ? <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description={t.noUsers} /> : (
          <Flex vertical role="group" aria-label={t.selectUsers} className="chat-user-results" gap="small">
            {items.map((user) => {
              const checked = selected.some(({ id }) => id === user.id);
              const Component = single ? Radio : Checkbox;
              return (
                <Component key={user.id} data-testid={`chat-user-${user.id}`} checked={checked}
                  disabled={!single && !checked && selected.length >= limit} onChange={() => toggle(user)}>
                  {user.displayName}
                </Component>
              );
            })}
          </Flex>
        )}
      <Flex gap="small">
        <Button disabled={page <= 1 || users.isPending} onClick={() => setSearch({ text, page: page - 1 })}>{t.previousUsers}</Button>
        <Button disabled={!users.data || page * users.data.pageSize >= users.data.total || users.isPending}
          onClick={() => setSearch({ text, page: page + 1 })}>{t.nextUsers}</Button>
      </Flex>
    </Flex>
  );
}
