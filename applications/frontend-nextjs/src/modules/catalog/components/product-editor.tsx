import { Alert, App, Button, Form, Input, Modal, Select, Space } from "antd";
import type { CatalogProduct, CatalogProductInput } from "@/lib/api/generated/types.gen";
import { useCatalogText, useProductEditor } from "../hooks/use-catalog";
import { describeError } from "../utils/errors";
import { isPrice, isSku } from "../utils/validation";
import { CategorySelect } from "./category-select";

export function ProductEditor({ product, onClose }: { product?: CatalogProduct; onClose: () => void }) {
  const { t } = useCatalogText();
  const { message } = App.useApp();
  const save = useProductEditor(product?.id);

  return (
    <Modal
      open
      title={product ? t.editProduct : t.addProduct}
      footer={null}
      onCancel={onClose}
      closable={!save.isPending}
      keyboard={!save.isPending}
      mask={{ closable: !save.isPending }}
    >
      <Form<CatalogProductInput>
        layout="vertical"
        autoComplete="off"
        disabled={save.isPending}
        initialValues={{
          name: product?.name ?? "", sku: product?.sku ?? "", description: product?.description ?? "",
          categoryId: product?.categoryId, price: product?.price ?? "", status: product?.status ?? "ACTIVE",
        }}
        scrollToFirstError={{ focus: true }}
        onFinish={(fields) => {
          if (save.isPending) return;
          save.mutate({
            name: fields.name.trim(), sku: fields.sku.trim(), description: fields.description?.trim() ?? "",
            categoryId: fields.categoryId, price: fields.price.trim(), status: fields.status,
          }, {
            onSuccess: () => {
              void message.success(t.saved);
              onClose();
            },
          });
        }}
      >
        <Form.Item name="name" label={t.name} rules={[{ required: true, whitespace: true, message: t.required }]}>
          <Input maxLength={255} />
        </Form.Item>
        <Form.Item name="sku" label={t.sku} rules={[
          { required: true, whitespace: true, message: t.required },
          { validator: (_, value: unknown) => !value || (typeof value === "string" && isSku(value.trim())) ? Promise.resolve() : Promise.reject(new Error(t.invalidSku)) },
        ]}>
          <Input maxLength={100} />
        </Form.Item>
        <Form.Item name="categoryId" label={t.category} rules={[{ required: true, message: t.required }]}>
          <CategorySelect label={t.category} initialName={product?.categoryName} />
        </Form.Item>
        <Form.Item name="description" label={t.description}>
          <Input.TextArea rows={3} maxLength={10_000} />
        </Form.Item>
        <Form.Item name="price" label={t.price} rules={[
          { required: true, message: t.required },
          { validator: (_, value: unknown) => !value || (typeof value === "string" && isPrice(value.trim())) ? Promise.resolve() : Promise.reject(new Error(t.invalidPrice)) },
        ]}>
          <Input inputMode="decimal" maxLength={20} />
        </Form.Item>
        <Form.Item name="status" label={t.status} rules={[{ required: true, message: t.required }]}>
          <Select virtual={false} options={[{ value: "ACTIVE", label: t.active }, { value: "INACTIVE", label: t.inactive }]} />
        </Form.Item>
        {save.isError && <Alert type="error" showIcon title={describeError(save.error, t.saveError, t)} />}
        <Space className="catalog-form-actions" wrap>
          <Button onClick={onClose}>{t.cancel}</Button>
          <Button type="primary" htmlType="submit" loading={save.isPending}>{t.save}</Button>
        </Space>
      </Form>
    </Modal>
  );
}
