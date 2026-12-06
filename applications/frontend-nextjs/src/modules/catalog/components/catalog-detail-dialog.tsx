import { Button, Modal } from "antd";
import type { ReactNode } from "react";

import { useCatalogText, useCategory, useProduct } from "../hooks/use-catalog";
import { CatalogLoadState } from "./catalog-load-state";
import { CategoryDetails } from "./category-details";
import { ProductDetails } from "./product-details";

function DetailDialog({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  const { t } = useCatalogText();
  return (
    <Modal
      open
      title={title}
      width={760}
      centered
      closable={false}
      styles={{ body: { maxHeight: "calc(100dvh - 11rem)", overflowY: "auto" } }}
      onCancel={onClose}
      footer={<Button onClick={onClose}>{t.close}</Button>}
    >
      <div className="catalog-detail">{children}</div>
    </Modal>
  );
}

export function CategoryDetailDialog({ id, onClose }: { id: string; onClose: () => void }) {
  const { t } = useCatalogText();
  const detail = useCategory(id);
  return (
    <DetailDialog title={t.categoryDetail} onClose={onClose}>
      {detail.data && !detail.isError ? (
        <>
          <h2>{detail.data.name}</h2>
          <CategoryDetails category={detail.data} />
        </>
      ) : <CatalogLoadState error={detail.error} retry={() => void detail.refetch()} missing={t.categoryMissing} />}
    </DetailDialog>
  );
}

export function ProductDetailDialog({ id, onClose }: { id: string; onClose: () => void }) {
  const { t } = useCatalogText();
  const detail = useProduct(id);
  return (
    <DetailDialog title={t.productDetail} onClose={onClose}>
      {detail.data && !detail.isError ? (
        <>
          <h2>{detail.data.name}</h2>
          <ProductDetails product={detail.data} />
        </>
      ) : <CatalogLoadState error={detail.error} retry={() => void detail.refetch()} missing={t.productMissing} />}
    </DetailDialog>
  );
}
