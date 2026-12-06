import { Alert, Button, Select, Spin } from "antd";
import { useEffect, useRef, useState, type AriaAttributes } from "react";

import { useCatalogText, useCategory, useCategoryOptions } from "../hooks/use-catalog";

type Option = { value: string; label: string };
const moreOption = "load-more";

export function CategorySelect({
  id, value, onChange, label, allowClear, initialName, disabled, ...aria
}: {
  id?: string;
  value?: string;
  onChange?: (value: string | undefined) => void;
  label: string;
  allowClear?: boolean;
  initialName?: string;
  disabled?: boolean;
} & AriaAttributes) {
  const { t } = useCatalogText();
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState("");
  const [query, setQuery] = useState("");
  const keepOpen = useRef(false);
  const [picked, setPicked] = useState<Option>();
  const normalized = search.trim();
  const settled = normalized === query;
  const categories = useCategoryOptions(query, open && settled);
  const items = settled ? categories.data?.pages.flatMap((page) => page.items) ?? [] : [];
  const choices = new Map(items.map(({ id, name }) => [id, { value: id, label: name }]));
  const valueIsVisible = Boolean(value && choices.has(value));
  const fallback = useCategory(value ?? "", Boolean(value && !valueIsVisible));
  const fallbackName = fallback.data?.name ?? (picked?.value === value ? picked?.label : initialName);
  const options = Array.from(choices.values());
  if (settled && categories.hasNextPage) options.push({ value: moreOption, label: t.moreCategories });
  const empty = query ? t.noMatches : allowClear ? t.noCategories : t.noCategoryForProduct;

  useEffect(() => {
    const timeout = setTimeout(() => setQuery(normalized), 250);
    return () => clearTimeout(timeout);
  }, [normalized]);

  function fetchMore() {
    if (settled && categories.hasNextPage && !categories.isFetching) void categories.fetchNextPage();
  }

  return (
    <Select<string, Option>
      {...aria}
      id={id}
      aria-label={label}
      value={value}
      open={open}
      disabled={disabled}
      onOpenChange={(next) => {
        if (!next && keepOpen.current) {
          keepOpen.current = false;
          return;
        }
        setOpen(next);
        if (!next) setSearch("");
      }}
      allowClear={allowClear}
      placeholder={allowClear ? t.all : label}
      virtual={false}
      labelRender={({ label: optionLabel }) => (value ? (choices.get(value)?.label ?? fallbackName ?? optionLabel ?? t.category) : optionLabel)}
      showSearch={{ searchValue: search, filterOption: false, autoClearSearchValue: false, onSearch: (text) => setSearch(text.slice(0, 100)) }}
      loading={open && (!settled || categories.isFetching)}
      options={options}
      onChange={(next) => {
        if (next === moreOption) {
          keepOpen.current = true;
          fetchMore();
          return;
        }
        setPicked(choices.get(next));
        onChange?.(next);
      }}
      notFoundContent={!settled || categories.isPending ? <Spin size="small" /> : categories.isError ? <span>{t.loadError}</span> : empty}
      popupRender={(menu) => (
        <>
          {menu}
          {settled && categories.isError && (
            <Alert title={t.loadError} type="error" showIcon action={<Button size="small" onMouseDown={(event) => event.preventDefault()}
              onClick={() => void categories.refetch()}>{t.retry}</Button>} />
          )}
        </>
      )}
    />
  );
}
