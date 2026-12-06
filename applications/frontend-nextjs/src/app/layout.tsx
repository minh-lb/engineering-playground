import { AntdRegistry } from "@ant-design/nextjs-registry";
import type { Metadata } from "next";
import { Suspense } from "react";

import { QueryProvider } from "@/providers/query-provider";

import "./globals.css";

export const metadata: Metadata = {
  title: "Engineering Playground",
  description: "Môi trường thực hành phát triển phần mềm.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="vi">
      <body>
        {/* The Ant Design CSS-in-JS registry reads random values during render. */}
        <Suspense fallback={<p role="status" className="page-shell">Engineering Playground</p>}>
          <AntdRegistry><QueryProvider>{children}</QueryProvider></AntdRegistry>
        </Suspense>
      </body>
    </html>
  );
}
