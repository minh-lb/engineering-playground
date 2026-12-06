"use client";

import { Button, Card, Empty } from "antd";
import Link from "next/link";
import { useState } from "react";

import { CatalogLoadState } from "../components/catalog-load-state";
import { CategoryEditor } from "../components/category-editor";
import { useCatalogText, useCategories } from "../hooks/use-catalog";
import { catalogRoutes } from "../utils/catalog-routes";

export function CategoryList() {
  const { t } = useCatalogText();
  const list = useCategories();
  const [creating, setCreating] = useState(false);

  return (
    <section aria-labelledby="categories-title">
      <div className="catalog-heading">
        <h1 id="categories-title">{t.categories}</h1>
        <Button type="primary" onClick={() => setCreating(true)}>{t.addCategory}</Button>
      </div>
      {!list.data || list.isError ? (
        <CatalogLoadState error={list.error} retry={() => void list.refetch()} />
      ) : list.data.length === 0 ? (
        <Empty description={t.noCategories} />
      ) : (
        <ul className="catalog-grid">
          {list.data.map((category) => (
            <li key={category.id}>
              <Card title={<h2><Link href={catalogRoutes.category(category.id)}>{category.name}</Link></h2>}>
                {category.description || "–"}
              </Card>
            </li>
          ))}
        </ul>
      )}
      {creating && <CategoryEditor onClose={() => setCreating(false)} />}
    </section>
  );
}
