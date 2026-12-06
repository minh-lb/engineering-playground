"use client";

import { Button, Card, Descriptions, Space } from "antd";
import Link from "next/link";
import { useState } from "react";

import { CatalogLoadState } from "../components/catalog-load-state";
import { CategoryEditor } from "../components/category-editor";
import { DeleteCatalogItem } from "../components/delete-catalog-item";
import { useCatalogText, useCategory } from "../hooks/use-catalog";
import { catalogRoutes } from "../utils/catalog-routes";

export function CategoryPage({ id }: { id: string }) {
  const { locale, t } = useCatalogText();
  const detail = useCategory(id);
  const [dialog, setDialog] = useState<"edit" | "delete">();
  const dates = new Intl.DateTimeFormat(locale, { dateStyle: "medium", timeZone: "UTC" });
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
            <Descriptions column={1} items={[
              { key: "description", label: t.description, children: category.description || "–" },
              { key: "created", label: t.created, children: dates.format(new Date(category.createdAt)) },
              { key: "updated", label: t.updated, children: dates.format(new Date(category.updatedAt)) },
            ]} />
          </Card>
          {dialog === "edit" && <CategoryEditor category={category} onClose={() => setDialog(undefined)} />}
          {dialog === "delete" && <DeleteCatalogItem type="category" id={id} onClose={() => setDialog(undefined)} />}
        </>
      )}
    </section>
  );
}
