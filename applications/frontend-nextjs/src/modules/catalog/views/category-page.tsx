"use client";

import { Button, Card, Space } from "antd";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";

import { CategoryDetails } from "../components/category-details";
import { CatalogLoadState } from "../components/catalog-load-state";
import { CategoryEditor } from "../components/category-editor";
import { DeleteCatalogItem } from "../components/delete-catalog-item";
import { useCatalogText, useCategory } from "../hooks/use-catalog";
import { catalogRoutes } from "../utils/catalog-routes";

export function CategoryPage({ id }: { id: string }) {
  const { t } = useCatalogText();
  const router = useRouter();
  const detail = useCategory(id);
  const [dialog, setDialog] = useState<"edit" | "delete">();
  const category = detail.data;

  return (
    <section className="catalog-detail" aria-label={t.categories}>
      <Link href={catalogRoutes.categories}>← {t.categories}</Link>
      {!category || detail.isError ? (
        <CatalogLoadState error={detail.error} retry={() => void detail.refetch()} missing={t.categoryMissing} />
      ) : (
        <>
          <div className="catalog-heading">
            <h1>{category.name}</h1>
            <Space wrap>
              <Button onClick={() => setDialog("edit")}>{t.edit}</Button>
              <Button danger onClick={() => setDialog("delete")}>{t.remove}</Button>
            </Space>
          </div>
          <Card>
            <CategoryDetails category={category} />
          </Card>
          {dialog === "edit" && <CategoryEditor category={category} onClose={() => setDialog(undefined)} />}
          {dialog === "delete" && <DeleteCatalogItem type="category" id={id} name={category.name}
            onClose={() => setDialog(undefined)}
            onDeleted={() => {
              setDialog(undefined);
              router.replace(catalogRoutes.categories);
            }} />}
        </>
      )}
    </section>
  );
}
