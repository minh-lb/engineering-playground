import { Alert, App, Modal } from "antd";
import { useRouter } from "next/navigation";

import { useCatalogDeletion, useCatalogText } from "../hooks/use-catalog";
import { catalogRoutes } from "../utils/catalog-routes";
import { describeError } from "../utils/errors";

export function DeleteCatalogItem({ type, id, onClose }: { type: "category" | "product"; id: string; onClose: () => void }) {
  const router = useRouter();
  const { message } = App.useApp();
  const { t } = useCatalogText();
  const remove = useCatalogDeletion(type, id);
  const category = type === "category";
  return (
    <Modal
      open
      title={category ? t.deleteCategory : t.deleteProduct}
      onCancel={onClose}
      closable={!remove.isPending}
      keyboard={!remove.isPending}
      mask={{ closable: !remove.isPending }}
      cancelButtonProps={{ disabled: remove.isPending }}
      cancelText={t.cancel}
      okButtonProps={{ danger: true }}
      okText={t.remove}
      confirmLoading={remove.isPending}
      onOk={() => {
        if (remove.isPending) return;
        remove.mutate(undefined, { onSuccess: () => {
          void message.success(t.deleted);
          onClose();
          router.replace(category ? catalogRoutes.categories : catalogRoutes.products);
        } });
      }}
    >
      <p>{t.deletePrompt}</p>
      {remove.isError && <Alert type="error" showIcon title={describeError(remove.error, t.deleteError, t)} />}
    </Modal>
  );
}
