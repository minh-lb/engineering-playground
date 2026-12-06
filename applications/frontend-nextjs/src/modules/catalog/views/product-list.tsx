"use client";

import { Button, Select, Table, Tag, type TableColumnsType } from "antd";

import { useId } from "react";

import type { CatalogProduct, CatalogStatus } from "@/lib/api/generated/types.gen";
import { ProductDetailDialog } from "../components/catalog-detail-dialog";
import { CatalogImage } from "../components/catalog-image";
import { CatalogLoadState } from "../components/catalog-load-state";
import { CatalogPagination } from "../components/catalog-pagination";
import { CatalogSearch } from "../components/catalog-search";
import { CatalogRowActions } from "../components/catalog-row-actions";
import { CategorySelect } from "../components/category-select";
import { DeleteCatalogItem } from "../components/delete-catalog-item";
import { ProductEditor } from "../components/product-editor";
import { useCatalogText, useProducts } from "../hooks/use-catalog";
import { useCatalogDialog } from "../hooks/use-catalog-dialog";
import { useCatalogListState } from "../hooks/use-catalog-list-state";
import { productImageUrl } from "../utils/catalog-routes";

export function ProductList() {
  const { t } = useCatalogText();
  const categoryId = useId();
  const statusId = useId();
  const filters = useCatalogListState<{ categoryId?: string; status?: CatalogStatus }>({});
  const list = useProducts(filters.query);
  const filtered = Boolean(filters.query.q || filters.filters.categoryId || filters.filters.status);
  const controlsActive = filters.searchActive || filtered;
  const total = !list.isError ? list.data?.total : undefined;
  filters.reconcile(list.isFetching ? undefined : total);
  const { dialog, open, close, fallback } = useCatalogDialog<CatalogProduct>();
  const columns: TableColumnsType<CatalogProduct> = [
    {
      title: t.primary,
      width: 100,
      key: "image",
      render: (_, item) => {
        const image = item.images.find(({ isPrimary }) => isPrimary);
        return image ? (
          <CatalogImage compact key={image.id} src={productImageUrl(item.id, image.id)} alt={`${t.primary}: ${item.name}`} />
        ) : "–";
      },
    },
    { title: t.name, dataIndex: "name", rowScope: "row" },
    { title: t.sku, dataIndex: "sku", width: 110 },
    { title: t.category, dataIndex: "categoryName" },
    { title: t.price, dataIndex: "price", width: 163, align: "right" },
    {
      title: t.status,
      dataIndex: "status",
      width: 132,
      render: (status: CatalogProduct["status"]) =>
        <Tag color={status === "ACTIVE" ? "green" : "default"}>{status === "ACTIVE" ? t.active : t.inactive}</Tag>,
    },
    {
      title: t.actions,
      width: 124,
      key: "actions",
      render: (_, item) => <CatalogRowActions onAction={(type, button) => open({ type, item }, button)} />,
    },
  ];

  return (
    <section aria-labelledby="products-title">
      <div className="catalog-heading">
        <h1 id="products-title">{t.products}</h1>
        <Button ref={fallback} type="primary" aria-haspopup="dialog" onClick={(event) => open({ type: "create" }, event.currentTarget as HTMLButtonElement)}>{t.addProduct}</Button>
      </div>
      <div className="catalog-list-controls">
        <CatalogSearch placeholder={t.productSearch} value={filters.searchInput} onChange={filters.setSearchInput} onSubmit={filters.applySearch} />
        <div className="catalog-filter">
          <label htmlFor={categoryId}>{t.category}</label>
          <CategorySelect
            id={categoryId}
            label={t.category}
            value={filters.filters.categoryId}
            allowClear
            onChange={(categoryId) => filters.changeFilters({ ...filters.filters, categoryId })}
          />
        </div>
        <div className="catalog-filter">
          <label htmlFor={statusId}>{t.status}</label>
          <Select<CatalogStatus>
            id={statusId}
            placeholder={t.all}
            allowClear
            virtual={false}
            value={filters.filters.status}
            options={[{ value: "ACTIVE", label: t.active }, { value: "INACTIVE", label: t.inactive }]}
            onChange={(status) => filters.changeFilters({ ...filters.filters, status })}
          />
        </div>
        <Button disabled={!controlsActive} onClick={filters.clear}>{t.clearFilters}</Button>
      </div>
      {!list.data || list.isError ? (
        <CatalogLoadState error={list.error} retry={() => void list.refetch()} />
      ) : (
        <div className="catalog-table-scroll catalog-table-scroll--products" tabIndex={0} role="region" aria-label={t.productTable}>
          <Table<CatalogProduct>
            columns={columns}
            dataSource={list.data.items}
            rowKey="id"
            size="small"
            tableLayout="fixed"
            locale={{ emptyText: filtered ? t.noMatches : t.noProducts }}
            pagination={false}
          />
        </div>
      )}
      <CatalogPagination page={filters.page} pageSize={filters.pageSize} total={total}
        onPageChange={filters.setPage} onPageSizeChange={filters.resize} />
      {dialog?.type === "create" && <ProductEditor onClose={close} />}
      {dialog?.type === "detail" && <ProductDetailDialog id={dialog.item.id} onClose={close} />}
      {dialog?.type === "edit" && <ProductEditor product={dialog.item} onClose={close} />}
      {dialog?.type === "delete" && <DeleteCatalogItem type="product" id={dialog.item.id} name={dialog.item.name} onClose={close} />}
    </section>
  );
}
