"use client";

import { Alert, Button, Flex, Input, Select } from "antd";
import { useState, type FormEvent } from "react";

import { useLocale } from "@/providers/locale-provider";
import type { AuditFilters as Query } from "./audit-api";
import { optionsOf } from "./audit-helpers";
import { auditText } from "./audit-text";

type Fields = Pick<Query, "q" | "userId" | "eventName" | "from" | "to" | "action" | "module" | "status">;
const uuid = /^[\da-f]{8}(?:-[\da-f]{4}){3}-[\da-f]{12}$/i;

export function AuditFilters({ onApply }: { onApply: (filters: Query) => void }) {
  const t = auditText[useLocale()];
  const [draft, setDraft] = useState<Fields>({});
  const [error, setError] = useState<"invalidUser" | "invalidRange" | "invalidEventName">();
  function change<K extends keyof Fields>(key: K, value: Fields[K]) {
    setDraft((current) => ({ ...current, [key]: value }));
    setError(undefined);
  }
  function apply(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const userId = draft.userId?.trim();
    const eventName = draft.eventName?.trim() || undefined;
    if (eventName && !/^[A-Z][a-zA-Z0-9]{0,99}$/.test(eventName)) return setError("invalidEventName");
    if (userId && !uuid.test(userId)) return setError("invalidUser");
    // datetime-local represents the viewer's timezone; the API receives a UTC instant.
    const from = draft.from ? new Date(draft.from) : undefined;
    const to = draft.to ? new Date(draft.to) : undefined;
    if ((from && !Number.isFinite(+from)) || (to && !Number.isFinite(+to)) ||
      (from && to && from > to)) return setError("invalidRange");
    onApply({ ...draft, q: draft.q?.trim() || undefined, userId: userId || undefined, eventName,
      from: from?.toISOString(), to: to?.toISOString() });
  }
  return (
    <form onSubmit={apply}>
      <div className="audit-filter-grid">
        <label>{t.search}<Input maxLength={100} value={draft.q ?? ""} onChange={(e) => change("q", e.target.value)} /></label>
        <label>{t.userId}<Input maxLength={36} value={draft.userId ?? ""} onChange={(e) => change("userId", e.target.value)} /></label>
        <label>{t.eventName}<Input maxLength={100} placeholder="UpdateProduct" value={draft.eventName ?? ""} onChange={(e) => change("eventName", e.target.value)} /></label>
        <label>{t.module}<Select aria-label={t.module} allowClear virtual={false} placeholder={t.all} value={draft.module} options={optionsOf(t.modules)} onChange={(v) => change("module", v)} /></label>
        <label>{t.action}<Select aria-label={t.action} allowClear virtual={false} placeholder={t.all} value={draft.action} options={optionsOf(t.actions)} onChange={(v) => change("action", v)} /></label>
        <label>{t.status}<Select aria-label={t.status} allowClear virtual={false} placeholder={t.all} value={draft.status} options={optionsOf(t.statuses)} onChange={(v) => change("status", v)} /></label>
        <label>{t.from}<Input type="datetime-local" value={draft.from ?? ""} onChange={(e) => change("from", e.target.value)} /></label>
        <label>{t.to}<Input type="datetime-local" value={draft.to ?? ""} onChange={(e) => change("to", e.target.value)} /></label>
      </div>
      {error && <Alert type="error" title={t[error]} />}
      <Flex gap="small" wrap style={{ marginBlock: 12 }}>
        <Button htmlType="submit" type="primary">{t.apply}</Button>
        <Button onClick={() => { setDraft({}); setError(undefined); onApply({}); }}>{t.clear}</Button>
      </Flex>
    </form>
  );
}
