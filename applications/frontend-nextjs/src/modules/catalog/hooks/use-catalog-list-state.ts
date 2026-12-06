import { useState } from "react";

import { catalogDefaultPageSize, catalogPageAfterResponse } from "../utils/list-pagination";

export function useCatalogListState<Filters extends object>(initialFilters: Filters) {
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(catalogDefaultPageSize);
  const [searchInput, setSearchInput] = useState("");
  const [search, setSearch] = useState("");
  const [filters, setFilters] = useState(initialFilters);

  return {
    query: { page, pageSize, q: search || undefined, ...filters },
    page,
    pageSize,
    searchInput,
    setSearchInput,
    searchActive: Boolean(search || searchInput),
    filters,
    setPage,
    resize: (size: number) => {
      setPage(1);
      setPageSize(size);
    },
    applySearch: () => {
      const normalized = searchInput.trim();
      setPage(1);
      setSearch(normalized);
      setSearchInput(normalized);
    },
    changeFilters: (next: Filters) => {
      setPage(1);
      setFilters(next);
    },
    clear: () => {
      setPage(1);
      setSearchInput("");
      setSearch("");
      setFilters(initialFilters);
    },
    // Reconcile an out-of-range page before paint after a deletion or a concurrent change.
    reconcile: (total: number | undefined) => {
      if (total === undefined) return;
      const validPage = catalogPageAfterResponse(page, total, pageSize);
      if (validPage !== page) setPage(validPage);
    },
  };
}
