"use client";

import { Button, Table, Tag, type TableColumnsType } from "antd";

import type { CatalogProduct } from "@/lib/api/generated/types.gen";
import { ProductDetailDialog } from "../components/catalog-detail-dialog";
import { CatalogImage } from "../components/catalog-image";
import { CatalogLoadState } from "../components/catalog-load-state";
import { CatalogRowActions } from "../components/catalog-row-actions";
import { DeleteCatalogItem } from "../components/delete-catalog-item";
import { ProductEditor } from "../components/product-editor";
import { useCatalogText, useProducts } from "../hooks/use-catalog";
import { useCatalogDialog } from "../hooks/use-catalog-dialog";
import { productImageUrl } from "../utils/catalog-routes";

export function ProductList() {
  const { t } = useCatalogText();
  const list = useProducts();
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
      {!list.data || list.isError ? (
        <CatalogLoadState error={list.error} retry={() => void list.refetch()} />
      ) : (
        <div className="catalog-table-scroll catalog-table-scroll--products" tabIndex={0} role="region" aria-label={t.productTable}>
          <Table<CatalogProduct>
            columns={columns}
            dataSource={list.data}
            rowKey="id"
            size="small"
            tableLayout="fixed"
            locale={{ emptyText: t.noProducts }}
            pagination={false}
          />
        </div>
      )}
      {dialog?.type === "create" && <ProductEditor onClose={close} />}
      {dialog?.type === "detail" && <ProductDetailDialog id={dialog.item.id} onClose={close} />}
      {dialog?.type === "edit" && <ProductEditor product={dialog.item} onClose={close} />}
      {dialog?.type === "delete" && <DeleteCatalogItem type="product" id={dialog.item.id} name={dialog.item.name} onClose={close} />}
    </section>
  );
}
