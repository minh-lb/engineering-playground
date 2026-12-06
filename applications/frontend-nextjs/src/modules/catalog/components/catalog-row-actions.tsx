import { Button, Space, Tooltip } from "antd";

import { useCatalogText } from "../hooks/use-catalog";
import type { CatalogRowAction } from "../hooks/use-catalog-dialog";

const icons = {
  detail: <><path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7-10-7-10-7Z" /><circle cx="12" cy="12" r="3" /></>,
  edit: <path d="m4 16-1 5 5-1L20.3 7.7a2.8 2.8 0 0 0-4-4L4 16ZM14 6l4 4" />,
  delete: <><path d="M3 6h18M9 6V3h6v3m4 0-1 15H6L5 6m5 4v7m4-7v7" /></>,
};

export function CatalogRowActions({
  onAction,
}: {
  onAction: (action: CatalogRowAction, trigger: HTMLButtonElement) => void;
}) {
  const { t } = useCatalogText();
  const actions = [
    ["detail", t.detail],
    ["edit", t.edit],
    ["delete", t.remove],
  ] as const;

  return (
    <Space size={2}>
      {actions.map(([action, label]) => (
        <Tooltip key={action} title={label}>
          <Button
            type="text"
            danger={action === "delete"}
            aria-label={label}
            aria-haspopup="dialog"
            icon={<svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">{icons[action]}</svg>}
            onClick={(event) => onAction(action, event.currentTarget as HTMLButtonElement)}
          />
        </Tooltip>
      ))}
    </Space>
  );
}
