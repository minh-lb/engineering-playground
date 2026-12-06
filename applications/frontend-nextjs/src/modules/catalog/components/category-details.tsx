import { Descriptions } from "antd";

import type { CatalogCategory } from "@/lib/api/generated/types.gen";
import { useCatalogText } from "../hooks/use-catalog";

export function CategoryDetails({ category }: { category: CatalogCategory }) {
  const { locale, t } = useCatalogText();
  const dates = new Intl.DateTimeFormat(locale, { dateStyle: "medium", timeZone: "UTC" });

  return (
    <Descriptions column={1} items={[
      { key: "description", label: t.description, children: category.description || "–" },
      { key: "created", label: t.created, children: dates.format(new Date(category.createdAt)) },
      { key: "updated", label: t.updated, children: dates.format(new Date(category.updatedAt)) },
    ]} />
  );
}
