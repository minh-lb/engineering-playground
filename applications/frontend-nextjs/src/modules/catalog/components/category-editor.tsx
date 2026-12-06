import { Alert, App, Button, Form, Input, Modal, Space } from "antd";

import type { CatalogCategory, CatalogCategoryInput } from "@/lib/api/generated/types.gen";
import { useCatalogText, useCategoryEditor } from "../hooks/use-catalog";
import { describeError } from "../utils/errors";

export function CategoryEditor({ category, onClose }: { category?: CatalogCategory; onClose: () => void }) {
  const { t } = useCatalogText();
  const { message } = App.useApp();
  const save = useCategoryEditor(category?.id);
  return (
    <Modal
      open
      title={category ? t.editCategory : t.addCategory}
      footer={null}
      onCancel={onClose}
      closable={!save.isPending}
      keyboard={!save.isPending}
      mask={{ closable: !save.isPending }}
    >
      <Form<CatalogCategoryInput>
        layout="vertical"
        autoComplete="off"
        disabled={save.isPending}
        initialValues={{ name: category?.name ?? "", description: category?.description ?? "" }}
        scrollToFirstError={{ focus: true }}
        onFinish={(fields) => {
          if (save.isPending) return;
          save.mutate({ name: fields.name.trim(), description: fields.description?.trim() ?? "" }, {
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
        <Form.Item name="description" label={t.description}>
          <Input.TextArea rows={3} maxLength={10_000} />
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
