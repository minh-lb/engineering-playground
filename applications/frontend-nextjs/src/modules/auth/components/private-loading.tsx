import { Spin } from "antd";

import { messages } from "@/lib/i18n/messages";

export function PrivateLoading() {
  return (
    <main className="private-loading" lang="vi">
      <div role="status" aria-live="polite">
        <span aria-hidden="true"><Spin size="large" /></span>
        <p>{messages.vi.common.privateLoading}</p>
      </div>
    </main>
  );
}
