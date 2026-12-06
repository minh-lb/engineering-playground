"use client";

import { useQuery } from "@tanstack/react-query";
import { Alert, Button, Table, Tag, type TableColumnsType } from "antd";
import { useState } from "react";

import type { AuditSummary } from "@/lib/api/generated/types.gen";
import { useLocale } from "@/providers/locale-provider";
import { readAuditPage, type AuditFilters as Query } from "./audit-api";
import { AuditDetail } from "./audit-detail";
import { AuditFilters } from "./audit-filters";
import { formatTime } from "./audit-helpers";
import { auditText } from "./audit-text";

export function AuditView({ userId }: { userId: string }) {
  const locale = useLocale();
  const t = auditText[locale];
  const [query, setQuery] = useState<Query>({ page: 1, pageSize: 10 });
  const [selected, select] = useState<string>();
  const list = useQuery({
    queryKey: ["audit-logs", userId, locale, query],
    queryFn: ({ signal }) => readAuditPage(locale, query, signal),
    retry: false,
  });
  const columns: TableColumnsType<AuditSummary> = [
    { title: t.time, key: "time", width: 185, render: (_, row) => formatTime(row.createdAt, locale) },
    { title: t.actor, key: "actor", render: (_, row) => row.actorIdentifier ?? t.unknown },
    { title: t.module, key: "module", width: 135, render: (_, row) => t.modules[row.module] },
    { title: t.action, key: "action", width: 165, render: (_, row) => <>
      {t.actions[row.action]}{row.eventName && <><br /><small>{row.eventName}</small></>}
    </> },
    { title: t.resource, key: "resource", render: (_, row) => [t.resources[row.resourceType], row.resourceId].filter(Boolean).join(" · ") },
    { title: t.status, key: "status", width: 110, render: (_, row) =>
      <Tag color={row.status === "SUCCESS" ? "green" : "red"}>{t.statuses[row.status]}</Tag> },
    { key: "details", width: 90, render: (_, row) =>
      <Button type="link" onClick={() => select(row.id)}>{t.details}</Button> },
  ];
  return (
    <section aria-labelledby="audit-title">
      <h1 id="audit-title">{t.title}</h1>
      <AuditFilters onApply={(filters) => setQuery({ ...filters, page: 1, pageSize: query.pageSize })} />
      {list.isError ? <Alert type="error" title={t.error}
        action={<Button onClick={() => void list.refetch()}>{t.retry}</Button>} /> : (
        <>
          {list.isPending && <div role="status">{t.loading}</div>}
          <Table<AuditSummary> columns={columns} dataSource={list.data?.items ?? []} size="small"
            rowKey="id" loading={list.isFetching} scroll={{ x: 1050 }}
            locale={{ emptyText: list.isPending ? " " : t.empty }}
            pagination={{ current: query.page, pageSize: query.pageSize, total: list.data?.total ?? 0,
              showSizeChanger: true, pageSizeOptions: [10, 20, 50],
              onChange: (page, pageSize) => setQuery({ ...query, page: pageSize === query.pageSize ? page : 1, pageSize }),
            }} />
        </>
      )}
      {selected && <AuditDetail id={selected} close={() => select(undefined)} />}
    </section>
  );
}
