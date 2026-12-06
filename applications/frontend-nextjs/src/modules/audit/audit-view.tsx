"use client";

import { useQuery } from "@tanstack/react-query";
import { Alert, Button, Table, Typography, type TableColumnsType } from "antd";
import { useState } from "react";

import type { AuditSummary } from "@/lib/api/generated/types.gen";
import { useLocale } from "@/providers/locale-provider";
import { readAuditPage, type AuditFilters as Query } from "./audit-api";
import { AuditDetail } from "./audit-detail";
import { AuditFilters } from "./audit-filters";
import { formatTime } from "./audit-helpers";
import { auditMessage } from "./audit-message";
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
    { title: t.time, key: "time", width: 180, render: (_, row) => formatTime(row.createdAt, locale) },
    { title: t.actor, key: "actor", width: 200, render: (_, row) =>
      <span style={{ overflowWrap: "anywhere" }}>{row.actorIdentifier ?? t.unknown}</span> },
    { title: t.content, key: "message", render: (_, row) => (
      <div style={{ overflowWrap: "anywhere" }}>
        <div>{auditMessage(row, locale)}</div>
        {row.resourceId && <Typography.Text type="secondary">{row.resourceId}</Typography.Text>}
      </div>
    ) },
    { title: t.actionsColumn, key: "details", width: 100, render: (_, row) =>
      <Button type="link" aria-haspopup="dialog" onClick={() => select(row.id)}>{t.details}</Button> },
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
            rowKey="id" loading={list.isFetching} scroll={{ x: 680 }}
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
