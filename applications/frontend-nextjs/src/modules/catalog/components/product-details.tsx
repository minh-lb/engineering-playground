import { Card, Descriptions, Tag } from "antd";
import Link from "next/link";

import type { CatalogProduct } from "@/lib/api/generated/types.gen";
import { useCatalogText } from "../hooks/use-catalog";
import { catalogRoutes } from "../utils/catalog-routes";
import { ProductImages } from "./product-images";

export function ProductDetails({ product, linkCategory = false }: { product: CatalogProduct; linkCategory?: boolean }) {
  const { locale, t } = useCatalogText();
  const dates = new Intl.DateTimeFormat(locale, { dateStyle: "medium", timeZone: "UTC" });
  const active = product.status === "ACTIVE";
  const category = linkCategory
    ? <Link href={catalogRoutes.category(product.categoryId)}>{product.categoryName}</Link>
    : product.categoryName;

  return (
    <>
      <Card>
        <Descriptions column={1} items={[
          { key: "sku", label: t.sku, children: product.sku },
          { key: "category", label: t.category, children: category },
          { key: "description", label: t.description, children: product.description || "–" },
          { key: "price", label: t.price, children: product.price },
          { key: "status", label: t.status, children: <Tag color={active ? "green" : "default"}>{active ? t.active : t.inactive}</Tag> },
          { key: "created", label: t.created, children: dates.format(new Date(product.createdAt)) },
          { key: "updated", label: t.updated, children: dates.format(new Date(product.updatedAt)) },
        ]} />
      </Card>
      <ProductImages product={product} />
    </>
  );
}
