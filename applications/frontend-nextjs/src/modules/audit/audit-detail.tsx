"use client";

import { useQuery } from "@tanstack/react-query";
import { Alert, Button, Descriptions, Modal, Spin } from "antd";

import { useLocale } from "@/providers/locale-provider";
import { readAuditDetail } from "./audit-api";
import { formatTime } from "./audit-helpers";
import { auditText } from "./audit-text";

export function AuditDetail({ id, close }: { id: string; close: () => void }) {
  const locale = useLocale();
  const t = auditText[locale];
  const detail = useQuery({
    queryKey: ["audit-detail", locale, id],
    queryFn: ({ signal }) => readAuditDetail(locale, id, signal),
    retry: false,
  });
  const row = detail.data;
  function field(key: string) {
    return (t.fields as Record<string, string>)[key] ?? key;
  }
  const before = row?.oldValues;
  const after = row?.newValues;
  const keys = [...new Set([...Object.keys(before ?? {}), ...Object.keys(after ?? {})])];
  function display(value: unknown): string {
    if (Array.isArray(value)) return value.length ? value.map((item) => field(String(item))).join(", ") : "–";
    return value == null ? "–" : String(value);
  }

  return (
    <Modal title={t.details} open onCancel={close} footer={null} width={760}>
      {detail.isPending && <div role="status"><Spin /> {t.loading}</div>}
      {detail.isError && <Alert type="error" title={t.error}
        action={<Button onClick={() => void detail.refetch()}>{t.retry}</Button>} />}
      {!detail.isError && row && <>
        <Descriptions size="small" column={1} items={[
          { key: "time", label: t.time, children: formatTime(row.createdAt, locale) },
          { key: "actor", label: t.actor, children: row.actorIdentifier ?? t.unknown },
          { key: "event", label: t.action, children: `${t.modules[row.module]} / ${t.actions[row.action]}` },
          { key: "event-name", label: t.eventName, children: row.eventName ?? "–" },
          { key: "event-source", label: t.eventSource, children: row.eventSource },
          { key: "status", label: t.status, children: t.statuses[row.status] },
          { key: "resource", label: t.resource, children: [t.resources[row.resourceType], row.resourceId].filter(Boolean).join(" · ") },
          { key: "request", label: t.requestId, children: row.requestId },
          { key: "browser", label: t.browser, children: row.userAgent ?? "–" },
          { key: "ip", label: t.ip, children: row.ipAddress ?? "–" },
          ...(row.errorMessage ? [{ key: "reason", label: t.reason, children: row.errorMessage }] : []),
        ]} />
        {keys.length > 0 && <div className="audit-comparison">
          <table>
            <thead><tr><th scope="col">{t.resource}</th><th scope="col">{t.old}</th><th scope="col">{t.next}</th></tr></thead>
            <tbody>{keys.map((key) => <tr key={key}><th scope="row">{field(key)}</th>
              <td>{display(before?.[key])}</td><td>{display(after?.[key])}</td></tr>)}</tbody>
          </table>
        </div>}
      </>}
    </Modal>
  );
}
