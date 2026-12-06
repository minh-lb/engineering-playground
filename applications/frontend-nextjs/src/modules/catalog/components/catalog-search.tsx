import { Button, Input } from "antd";
import { useId } from "react";

import { useCatalogText } from "../hooks/use-catalog";

export function CatalogSearch({
  value, onChange, onSubmit, placeholder,
}: {
  value: string;
  placeholder: string;
  onChange: (value: string) => void;
  onSubmit: () => void;
}) {
  const { t } = useCatalogText();
  const inputId = useId();
  return (
    <form className="catalog-search" onSubmit={(event) => {
      event.preventDefault();
      onSubmit();
    }}>
      <label htmlFor={inputId}>{t.search}</label>
      <div className="catalog-search-controls">
        <Input id={inputId} type="search" maxLength={100} placeholder={placeholder} value={value} onChange={(event) => onChange(event.currentTarget.value)} />
        <Button htmlType="submit">{t.searchSubmit}</Button>
      </div>
    </form>
  );
}
