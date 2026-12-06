import { Alert, App, Button, Card, Empty, Modal, Space, Tag } from "antd";
import { useEffect, useRef, useState, type ChangeEvent } from "react";

import type { CatalogProduct } from "@/lib/api/generated/types.gen";
import { useCatalogText, useProductImages } from "../hooks/use-catalog";
import { productImageUrl } from "../utils/catalog-routes";
import { describeError } from "../utils/errors";
import { acceptedImageTypes, isCatalogImage, maxImages } from "../utils/validation";
import { CatalogImage } from "./catalog-image";

type Preview = { file: File; url: string };

export function ProductImages({ product }: { product: CatalogProduct }) {
  const { t } = useCatalogText();
  const { message } = App.useApp();
  const action = useProductImages(product.id);
  const [selectionError, setSelectionError] = useState<"imageInvalid" | "imageCount">();
  const [previews, setPreviews] = useState<Preview[]>([]);
  const pendingPreviews = useRef<Preview[]>([]);
  const input = useRef<HTMLInputElement>(null);
  const [pendingDeletion, setPendingDeletion] = useState<string>();
  const available = maxImages - product.images.length;

  useEffect(() => () => {
    for (const preview of pendingPreviews.current) URL.revokeObjectURL(preview.url);
  }, []);

  function replacePreviews(next: Preview[]) {
    for (const preview of pendingPreviews.current) URL.revokeObjectURL(preview.url);
    pendingPreviews.current = next;
    setPreviews(next);
  }

  function chooseFiles(event: ChangeEvent<HTMLInputElement>) {
    const files = Array.from(event.currentTarget.files ?? []);
    setSelectionError(undefined);
    action.reset();
    if (files.length > available || files.some((file) => !isCatalogImage(file))) {
      setSelectionError(files.length > available ? "imageCount" : "imageInvalid");
      replacePreviews([]);
      event.currentTarget.value = "";
      return;
    }
    replacePreviews(files.map((file) => ({ file, url: URL.createObjectURL(file) })));
  }

  return (
    <Card className="catalog-image-panel">
      <h2>{t.images}</h2>
      {product.images.length > 0 ? (
        <ul className="catalog-grid">
          {product.images.map((image, index) => (
            <li key={image.id}>
              <CatalogImage src={productImageUrl(product.id, image.id)} alt={`${t.imageNumber} ${index + 1}: ${product.name}`} />
              <Space className="catalog-image-actions" wrap>
                {image.isPrimary ? <Tag color="blue">{t.primary}</Tag> : (
                  <Button
                    disabled={action.isPending}
                    onClick={() => action.mutate({ type: "set-primary", imageId: image.id }, {
                      onSuccess: () => void message.success(t.imageSaved),
                    })}
                  >{t.setPrimary}</Button>
                )}
                <Button danger disabled={action.isPending} onClick={() => {
                  action.reset();
                  setPendingDeletion(image.id);
                }}>{t.deleteImage}</Button>
              </Space>
            </li>
          ))}
        </ul>
      ) : <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description={t.noImages} />}
      <p id="catalog-image-rules">{t.imageRules}</p>
      <form onSubmit={(event) => {
        event.preventDefault();
        if (!previews.length || previews.length > available || action.isPending) return;
        action.mutate({ type: "upload", files: previews.map(({ file }) => file) }, {
          onSuccess: () => {
            if (input.current) input.current.value = "";
            replacePreviews([]);
            void message.success(t.imageSaved);
          },
        });
      }}>
        <div className="catalog-upload">
          <label htmlFor="catalog-image-files">{t.images}</label>
          <input
            id="catalog-image-files"
            ref={input}
            type="file"
            multiple
            accept={acceptedImageTypes.join(",")}
            aria-describedby="catalog-image-rules"
            disabled={available <= 0 || action.isPending}
            onChange={chooseFiles}
          />
          <Button
            type="primary"
            htmlType="submit"
            disabled={previews.length === 0 || previews.length > available || action.isPending}
            loading={action.isPending && action.variables.type === "upload"}
          >{t.upload}</Button>
        </div>
        {selectionError && <Alert type="error" showIcon title={t[selectionError]} />}
        {previews.length > available && <Alert type="warning" showIcon title={t.imageCount} />}
        {previews.length > 0 && (
          <ul className="catalog-grid catalog-previews" aria-label={t.preview}>
            {previews.map(({ file, url }) => (
              <li key={url}><CatalogImage src={url} alt={`${t.preview}: ${file.name}`} /></li>
            ))}
          </ul>
        )}
      </form>
      {action.isError && !pendingDeletion && (
        <Alert type="error" showIcon title={describeError(action.error, t.imageError, t)} />
      )}
      {pendingDeletion && (
        <Modal
          open
          title={t.deleteImage}
          onCancel={() => {
            action.reset();
            setPendingDeletion(undefined);
          }}
          closable={!action.isPending}
          keyboard={!action.isPending}
          mask={{ closable: !action.isPending }}
          cancelButtonProps={{ disabled: action.isPending }}
          cancelText={t.cancel}
          okButtonProps={{ danger: true }}
          okText={t.remove}
          confirmLoading={action.isPending}
          onOk={() => {
            if (action.isPending) return;
            action.mutate({ type: "delete", imageId: pendingDeletion }, {
              onSuccess: () => {
                setPendingDeletion(undefined);
                void message.success(t.imageSaved);
              },
            });
          }}
        >
          <p>{t.deletePrompt}</p>
          {action.isError && <Alert type="error" showIcon title={describeError(action.error, t.imageError, t)} />}
        </Modal>
      )}
    </Card>
  );
}
