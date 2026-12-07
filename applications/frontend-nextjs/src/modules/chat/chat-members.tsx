"use client";

import { useMutation, useQuery } from "@tanstack/react-query";
import { Alert, Button, Flex, Input, Modal, Popconfirm, Spin, Tag } from "antd";
import { useState } from "react";

import { ChatRequestError, lostChatAccess, type ChatApi, type Conversation, type PublicUser } from "./chat-api";
import { chatKeys } from "./chat-keys";
import type { ChatText } from "./chat-text";
import { ChatUserPicker } from "./chat-user-picker";

type Props = {
  api: ChatApi;
  userId: string;
  conversation: Conversation;
  t: ChatText;
  onClose: () => void;
  reconcile: () => void;
  onLeave: () => void;
};
type MemberAction = { kind: "rename"; name: string } | { kind: "add"; userIds: string[] }
  | { kind: "remove" | "transfer"; userId: string };

export function ChatMembers({ api, userId, conversation, t, onClose, reconcile, onLeave }: Props) {
  const { id, role, membershipVersion } = conversation;
  const [mode, setMode] = useState<"list" | "add" | "rename">("list");
  const [selected, setSelected] = useState<PublicUser[]>([]);
  const [name, setName] = useState(conversation.name ?? "");
  const members = useQuery({
    queryKey: [...chatKeys(userId).detail(id), "members", membershipVersion],
    queryFn: ({ signal }) => api.members(id, signal),
  });
  const change = useMutation({
    networkMode: "always",
    mutationFn: async (action: MemberAction) => {
      switch (action.kind) {
        case "rename": return api.rename(id, action.name);
        case "add": return api.add(id, action.userIds);
        case "remove": return api.remove(id, action.userId);
        case "transfer": return api.transfer(id, action.userId);
      }
    },
    onSettled: reconcile,
    onSuccess: (_, action) => {
      if (action.kind === "remove" && action.userId === userId) return onLeave();
      setMode("list");
    },
  });
  const canManage = role === "OWNER" && !members.isError;
  const dialogDisabled = change.isPending;
  const items = members.data?.items ?? [];

  return (
    <Modal open title={t.members} footer={null} onCancel={onClose} keyboard={!dialogDisabled}
      mask={{ closable: !dialogDisabled }} closable={!dialogDisabled}>
      <Flex vertical gap="middle">
        {change.isError && <Alert title={(change.error instanceof ChatRequestError && change.error.detail) || t.actionError} type="error" />}
        {members.isPending && <Spin />}
        {members.isError && <Alert title={lostChatAccess(members.error) ? t.noAccess : t.loadError} type="error" />}
        {mode === "rename" && canManage && (
          <Flex vertical gap="small">
            <label>{t.groupName}<Input value={name} maxLength={100} onChange={(event) => setName(event.target.value)} /></label>
            <Flex gap="small">
              <Button onClick={() => setMode("list")} disabled={dialogDisabled}>{t.cancel}</Button>
              <Button type="primary" disabled={!name.trim()} loading={dialogDisabled}
                onClick={() => change.mutate({ kind: "rename", name: name.trim() })}>{t.save}</Button>
            </Flex>
          </Flex>
        )}
        {mode === "add" && canManage && (
          <Flex vertical gap="small">
            <ChatUserPicker api={api} accountId={userId} t={t} selected={selected} onSelect={setSelected}
              exclude={items.map((member) => member.id)} />
            <Flex gap="small">
              <Button onClick={() => setMode("list")} disabled={dialogDisabled}>{t.cancel}</Button>
              <Button type="primary" disabled={!selected.length} loading={dialogDisabled}
                onClick={() => change.mutate({ kind: "add", userIds: selected.map(({ id }) => id) })}>{t.addMembers}</Button>
            </Flex>
          </Flex>
        )}
        {(mode === "list" || !canManage) && members.data && !members.isError && (
          <>
            <ul className="chat-member-list">
              {items.map((member) => (
                <li key={member.id} data-testid={`chat-member-${member.id}`}>
                  <Flex gap="small" wrap align="center">
                    <strong>{member.displayName}</strong>
                    <Tag>{member.role === "OWNER" ? t.owner : t.member}</Tag>
                    {canManage && member.id !== userId && (
                      <>
                        <Popconfirm title={t.transferConfirm} okText={t.save} cancelText={t.cancel}
                          onConfirm={() => change.mutateAsync({ kind: "transfer", userId: member.id }).catch(() => undefined)}>
                          <Button size="small" disabled={dialogDisabled} data-testid={`chat-transfer-${member.id}`}>{t.transfer}</Button>
                        </Popconfirm>
                        <Popconfirm title={t.removeConfirm} okText={t.save} cancelText={t.cancel} okButtonProps={{ danger: true }}
                          onConfirm={() => change.mutateAsync({ kind: "remove", userId: member.id }).catch(() => undefined)}>
                          <Button size="small" danger disabled={dialogDisabled} data-testid={`chat-remove-${member.id}`}>{t.remove}</Button>
                        </Popconfirm>
                      </>
                    )}
                  </Flex>
                </li>
              ))}
            </ul>
            <Flex wrap gap="small">
              {canManage && <>
                <Button data-testid="chat-rename" disabled={dialogDisabled} onClick={() => { change.reset(); setName(conversation.name ?? ""); setMode("rename"); }}>{t.rename}</Button>
                <Button data-testid="chat-add-members" disabled={dialogDisabled}
                  onClick={() => { change.reset(); setSelected([]); setMode("add"); }}>{t.addMembers}</Button>
              </>}
              {(role === "MEMBER" || conversation.memberCount === 1) && (
                <Popconfirm title={t.leaveConfirm} okText={t.leave} cancelText={t.cancel} okButtonProps={{ danger: true }}
                  onConfirm={() => change.mutateAsync({ kind: "remove", userId }).catch(() => undefined)}>
                  <Button danger data-testid="chat-leave" disabled={dialogDisabled}>{t.leave}</Button>
                </Popconfirm>
              )}
            </Flex>
          </>
        )}
      </Flex>
    </Modal>
  );
}
