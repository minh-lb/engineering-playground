"use client";

import { Button, Select, Table, type TableColumnsType } from "antd";

import { useId } from "react";

import type { CatalogCategory, CatalogCategoryUsage } from "@/lib/api/generated/types.gen";
import { CategoryDetailDialog } from "../components/catalog-detail-dialog";
import { CatalogLoadState } from "../components/catalog-load-state";
import { CatalogPagination } from "../components/catalog-pagination";
import { CatalogSearch } from "../components/catalog-search";
import { CatalogRowActions } from "../components/catalog-row-actions";
import { CategoryEditor } from "../components/category-editor";
import { DeleteCatalogItem } from "../components/delete-catalog-item";
import { useCatalogText, useCategories } from "../hooks/use-catalog";
import { useCatalogDialog } from "../hooks/use-catalog-dialog";
import { useCatalogListState } from "../hooks/use-catalog-list-state";

export function CategoryList() {
  const { t } = useCatalogText();
  const usageId = useId();
  const filters = useCatalogListState<{ usage?: CatalogCategoryUsage }>({});
  const list = useCategories(filters.query);
  const filtered = Boolean(filters.query.q || filters.filters.usage);
  const controlsActive = filters.searchActive || filtered;
  const total = !list.isError ? list.data?.total : undefined;
  filters.reconcile(list.isFetching ? undefined : total);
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
      <div className="catalog-list-controls">
        <CatalogSearch placeholder={t.categorySearch} value={filters.searchInput} onChange={filters.setSearchInput} onSubmit={filters.applySearch} />
        <div className="catalog-filter">
          <label htmlFor={usageId}>{t.usage}</label>
          <Select<CatalogCategoryUsage>
            id={usageId}
            placeholder={t.all}
            allowClear
            virtual={false}
            value={filters.filters.usage}
            options={[{ value: "WITH_PRODUCTS", label: t.withProducts }, { value: "WITHOUT_PRODUCTS", label: t.withoutProducts }]}
            onChange={(usage) => filters.changeFilters({ usage })}
          />
        </div>
        <Button disabled={!controlsActive} onClick={filters.clear}>{t.clearFilters}</Button>
      </div>
      {!list.data || list.isError ? (
        <CatalogLoadState error={list.error} retry={() => void list.refetch()} />
      ) : (
        <div className="catalog-table-scroll" tabIndex={0} role="region" aria-label={t.categoryTable}>
          <Table<CatalogCategory>
            columns={columns}
            dataSource={list.data.items}
            rowKey="id"
            size="small"
            tableLayout="fixed"
            locale={{ emptyText: filtered ? t.noMatches : t.noCategories }}
            pagination={false}
          />
        </div>
      )}
      <CatalogPagination page={filters.page} pageSize={filters.pageSize} total={total}
        onPageChange={filters.setPage} onPageSizeChange={filters.resize} />
      {dialog?.type === "create" && <CategoryEditor onClose={close} />}
      {dialog?.type === "detail" && <CategoryDetailDialog id={dialog.item.id} onClose={close} />}
      {dialog?.type === "edit" && <CategoryEditor category={dialog.item} onClose={close} />}
      {dialog?.type === "delete" && <DeleteCatalogItem type="category" id={dialog.item.id} name={dialog.item.name} onClose={close} />}
    </section>
  );
}
