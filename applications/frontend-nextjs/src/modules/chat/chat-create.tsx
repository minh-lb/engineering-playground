"use client";

import { useMutation } from "@tanstack/react-query";
import { Alert, Button, Flex, Input, Modal } from "antd";
import { useState } from "react";

import { ChatRequestError, type ChatApi, type Conversation, type PublicUser } from "./chat-api";
import type { ChatText } from "./chat-text";
import { ChatUserPicker } from "./chat-user-picker";

export function ChatCreate({ type, api, userId, t, onClose, onCreated }: {
  type: "DIRECT" | "GROUP";
  api: ChatApi;
  userId: string;
  t: ChatText;
  onClose: () => void;
  onCreated: (conversation: Conversation) => void;
}) {
  const [name, setName] = useState("");
  const [selected, setSelected] = useState<PublicUser[]>([]);
  const [attempted, setAttempted] = useState(false);
  const create = useMutation({
    networkMode: "always",
    mutationFn: api.create,
    onSuccess: onCreated,
  });
  const group = type === "GROUP";
  return (
    <Modal open title={group ? t.newGroup : t.newDirect} destroyOnHidden onCancel={onClose}
      mask={{ closable: !create.isPending }} keyboard={!create.isPending} closable={!create.isPending}
      footer={[
        <Button key="cancel" onClick={onClose} disabled={create.isPending}>{t.cancel}</Button>,
        <Button key="create" type="primary" data-testid="chat-create-submit" loading={create.isPending} onClick={() => {
          setAttempted(true);
          if (create.isPending || selected.length === 0 || (group && !name.trim())) return;
          create.mutate(group ? { type, name: name.trim(), memberIds: selected.map(({ id }) => id) } : { type, userId: selected[0].id });
        }}>{group ? t.newGroup : t.start}</Button>,
      ]}>
      <Flex vertical gap="middle">
        {group && (
          <label>
            {t.groupName}
            <Input data-testid="chat-group-name" maxLength={100} value={name} onChange={(event) => setName(event.target.value)}
              status={attempted && !name.trim() ? "error" : undefined} />
            {attempted && !name.trim() && <span role="alert">{t.nameRequired}</span>}
          </label>
        )}
        <ChatUserPicker api={api} accountId={userId} t={t} selected={selected} onSelect={setSelected} single={!group} />
        {attempted && !selected.length && <Alert title={t.usersRequired} type="error" />}
        {create.isError && <Alert title={(create.error instanceof ChatRequestError && create.error.detail) || t.actionError} type="error" />}
      </Flex>
    </Modal>
  );
}
