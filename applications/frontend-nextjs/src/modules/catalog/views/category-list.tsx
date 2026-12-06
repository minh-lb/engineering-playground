"use client";

import { Button, Table, type TableColumnsType } from "antd";

import type { CatalogCategory } from "@/lib/api/generated/types.gen";
import { CategoryDetailDialog } from "../components/catalog-detail-dialog";
import { CatalogLoadState } from "../components/catalog-load-state";
import { CatalogRowActions } from "../components/catalog-row-actions";
import { CategoryEditor } from "../components/category-editor";
import { DeleteCatalogItem } from "../components/delete-catalog-item";
import { useCatalogText, useCategories } from "../hooks/use-catalog";
import { useCatalogDialog } from "../hooks/use-catalog-dialog";

export function CategoryList() {
  const { t } = useCatalogText();
  const list = useCategories();
  const { dialog, open, close, fallback } = useCatalogDialog<CatalogCategory>();
  const columns: TableColumnsType<CatalogCategory> = [
    { title: t.name, dataIndex: "name", width: "33%", rowScope: "row" },
    { title: t.description, dataIndex: "description", render: (value: string) => value || "–" },
    {
      title: t.actions,
      width: 124,
      key: "actions",
      render: (_, item) => <CatalogRowActions onAction={(type, button) => open({ type, item }, button)} />,
    },
  ];

  return (
    <section aria-labelledby="categories-title">
      <div className="catalog-heading">
        <h1 id="categories-title">{t.categories}</h1>
        <Button ref={fallback} type="primary" aria-haspopup="dialog" onClick={(event) => open({ type: "create" }, event.currentTarget as HTMLButtonElement)}>{t.addCategory}</Button>
      </div>
      {!list.data || list.isError ? (
        <CatalogLoadState error={list.error} retry={() => void list.refetch()} />
      ) : (
        <div className="catalog-table-scroll" tabIndex={0} role="region" aria-label={t.categoryTable}>
          <Table<CatalogCategory>
            columns={columns}
            dataSource={list.data}
            rowKey="id"
            size="small"
            tableLayout="fixed"
            locale={{ emptyText: t.noCategories }}
            pagination={false}
          />
        </div>
      )}
      {dialog?.type === "create" && <CategoryEditor onClose={close} />}
      {dialog?.type === "detail" && <CategoryDetailDialog id={dialog.item.id} onClose={close} />}
      {dialog?.type === "edit" && <CategoryEditor category={dialog.item} onClose={close} />}
      {dialog?.type === "delete" && <DeleteCatalogItem type="category" id={dialog.item.id} name={dialog.item.name} onClose={close} />}
    </section>
  );
}
