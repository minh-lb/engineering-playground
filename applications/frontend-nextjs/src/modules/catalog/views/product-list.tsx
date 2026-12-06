"use client";

import { Button, Card, Descriptions, Empty, Tag } from "antd";
import Link from "next/link";
import { useState } from "react";

import { CatalogImage } from "../components/catalog-image";
import { CatalogLoadState } from "../components/catalog-load-state";
import { ProductEditor } from "../components/product-editor";
import { useCatalogText, useProducts } from "../hooks/use-catalog";
import { catalogRoutes, productImageUrl } from "../utils/catalog-routes";

export function ProductList() {
  const { t } = useCatalogText();
  const list = useProducts();
  const [creating, setCreating] = useState(false);

  return (
    <section aria-labelledby="products-title">
      <div className="catalog-heading">
        <h1 id="products-title">{t.products}</h1>
        <Button type="primary" onClick={() => setCreating(true)}>{t.addProduct}</Button>
      </div>
      {!list.data || list.isError ? (
        <CatalogLoadState error={list.error} retry={() => void list.refetch()} />
      ) : list.data.length === 0 ? (
        <Empty description={t.noProducts} />
      ) : (
        <ul className="catalog-grid">
          {list.data.map((product) => {
            const primary = product.images.find((image) => image.isPrimary);
            return (
              <li key={product.id}>
                <Card title={<h2><Link href={catalogRoutes.product(product.id)}>{product.name}</Link></h2>}>
                  {primary && (
                    <CatalogImage key={primary.id} src={productImageUrl(product.id, primary.id)} alt={`${t.primary}: ${product.name}`} />
                  )}
                  <Descriptions size="small" column={1} items={[
                    { key: "sku", label: t.sku, children: product.sku },
                    { key: "category", label: t.category, children: product.categoryName },
                    { key: "price", label: t.price, children: product.price },
                    { key: "status", label: t.status, children: <Tag color={product.status === "ACTIVE" ? "green" : "default"}>{product.status === "ACTIVE" ? t.active : t.inactive}</Tag> },
                  ]} />
                </Card>
              </li>
            );
          })}
        </ul>
      )}
      {creating && <ProductEditor onClose={() => setCreating(false)} />}
    </section>
  );
}
