import { Suspense, type ReactNode } from "react";

import Loading from "./loading";

import { PrivateView } from "@/modules/auth/server";

// Entering this segment may intentionally redirect before there is a private view to validate.
export const instant = false;

export default function PrivateLayout({ children }: { children: ReactNode }) {
  return (
    <Suspense fallback={<Loading />}>
      <PrivateView>{children}</PrivateView>
    </Suspense>
  );
}
