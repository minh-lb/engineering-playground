import { Suspense, type ReactNode } from "react";

import { PrivateView } from "@/modules/auth/server";

// Entering this segment may intentionally redirect before there is a private view to validate.
export const instant = false;

export default function PrivateLayout({ children }: { children: ReactNode }) {
  return (
    <Suspense fallback={<p role="status" className="page-shell">Engineering Playground</p>}>
      <PrivateView>{children}</PrivateView>
    </Suspense>
  );
}
