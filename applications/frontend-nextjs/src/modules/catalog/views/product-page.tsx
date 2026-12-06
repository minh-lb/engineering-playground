"use client";

import { Button, Space } from "antd";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";

import { ProductDetails } from "../components/product-details";
import { CatalogLoadState } from "../components/catalog-load-state";
import { DeleteCatalogItem } from "../components/delete-catalog-item";
import { ProductEditor } from "../components/product-editor";
import { useCatalogText, useProduct } from "../hooks/use-catalog";
import { catalogRoutes } from "../utils/catalog-routes";

export function ProductPage({ id }: { id: string }) {
  const { t } = useCatalogText();
  const router = useRouter();
  const detail = useProduct(id);
  const [dialog, setDialog] = useState<"edit" | "delete">();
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
          <ProductDetails product={product} linkCategory />
          {dialog === "edit" && <ProductEditor product={product} onClose={() => setDialog(undefined)} />}
          {dialog === "delete" && <DeleteCatalogItem type="product" id={id} name={product.name}
            onClose={() => setDialog(undefined)}
            onDeleted={() => {
              setDialog(undefined);
              router.replace(catalogRoutes.products);
            }} />}
        </>
      )}
    </section>
  );
}
