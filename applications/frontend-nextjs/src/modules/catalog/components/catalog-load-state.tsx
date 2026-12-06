import { Alert, Button, Spin } from "antd";

import { useCatalogText } from "../hooks/use-catalog";
import { describeError, isNotFound } from "../utils/errors";

export function CatalogLoadState({ error, retry, missing }: { error: unknown; retry: () => void; missing?: string }) {
  const { t } = useCatalogText();
  if (!error) return <div role="status"><Spin size="small" /> {t.loading}</div>;
  const notFound = Boolean(missing && isNotFound(error));
  return (
    <Alert
      type={notFound ? "warning" : "error"}
      showIcon
      title={notFound ? missing : describeError(error, t.loadError, t)}
      action={notFound ? undefined : <Button onClick={retry}>{t.retry}</Button>}
    />
  );
}
