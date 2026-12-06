"use client";

import { Button, Card, Descriptions, Space, Tag } from "antd";
import Link from "next/link";
import { useState } from "react";

import { CatalogLoadState } from "../components/catalog-load-state";
import { DeleteCatalogItem } from "../components/delete-catalog-item";
import { ProductEditor } from "../components/product-editor";
import { ProductImages } from "../components/product-images";
import { useCatalogText, useProduct } from "../hooks/use-catalog";
import { catalogRoutes } from "../utils/catalog-routes";

export function ProductPage({ id }: { id: string }) {
  const { locale, t } = useCatalogText();
  const detail = useProduct(id);
  const [dialog, setDialog] = useState<"edit" | "delete">();
  const dates = new Intl.DateTimeFormat(locale, { dateStyle: "medium", timeZone: "UTC" });
  const product = detail.data;

  return (
    <section className="catalog-detail" aria-label={t.products}>
      <Link href={catalogRoutes.products}>← {t.products}</Link>
      {!product || detail.isError ? (
        <CatalogLoadState error={detail.error} retry={() => void detail.refetch()} missing={t.productMissing} />
      ) : (
        <>
          <div className="catalog-heading">
            <h1>{product.name}</h1>
            <Space wrap>
              <Button onClick={() => setDialog("edit")}>{t.edit}</Button>
              <Button danger onClick={() => setDialog("delete")}>{t.remove}</Button>
            </Space>
          </div>
          <Card>
            <Descriptions column={1} items={[
              { key: "sku", label: t.sku, children: product.sku },
              { key: "category", label: t.category, children: <Link href={catalogRoutes.category(product.categoryId)}>{product.categoryName}</Link> },
              { key: "description", label: t.description, children: product.description || "–" },
              { key: "price", label: t.price, children: product.price },
              { key: "status", label: t.status, children: <Tag color={product.status === "ACTIVE" ? "green" : "default"}>{product.status === "ACTIVE" ? t.active : t.inactive}</Tag> },
              { key: "created", label: t.created, children: dates.format(new Date(product.createdAt)) },
              { key: "updated", label: t.updated, children: dates.format(new Date(product.updatedAt)) },
            ]} />
          </Card>
          <ProductImages product={product} />
          {dialog === "edit" && <ProductEditor product={product} onClose={() => setDialog(undefined)} />}
          {dialog === "delete" && <DeleteCatalogItem type="product" id={id} onClose={() => setDialog(undefined)} />}
        </>
      )}
    </section>
  );
}
