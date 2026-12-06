import { Button } from "antd";
import { useId } from "react";

import { useCatalogText } from "../hooks/use-catalog";
import { catalogLastPage, catalogPageSizes } from "../utils/list-pagination";

export function CatalogPagination({
  page, pageSize, total, onPageChange, onPageSizeChange,
}: {
  page: number;
  pageSize: number;
  total: number | undefined;
  onPageChange: (page: number) => void;
  onPageSizeChange: (size: number) => void;
}) {
  const { t } = useCatalogText();
  const sizeId = useId();
  const last = total === undefined ? undefined : catalogLastPage(total, pageSize);

  return (
    <nav className="catalog-pagination" aria-label={t.pagination}>
      <div className="catalog-pagination-size">
        <label htmlFor={sizeId}>{t.pageSize}</label>
        <select id={sizeId} value={pageSize} onChange={(event) => onPageSizeChange(Number(event.currentTarget.value))}>
          {catalogPageSizes.map((size) => <option key={size} value={size}>{size}</option>)}
        </select>
      </div>
      <div className="catalog-pagination-controls">
        <Button disabled={page <= 1} onClick={() => onPageChange(page - 1)}>{t.previousPage}</Button>
        <output className="catalog-pagination-status" aria-live="polite">
          {last === undefined ? t.pageLoading(page) : t.pageSummary(page, last, total ?? 0)}
        </output>
        <Button disabled={last === undefined || page >= last} onClick={() => onPageChange(page + 1)}>{t.nextPage}</Button>
      </div>
    </nav>
  );
}
