import type { NextConfig } from "next";

import { backendOrigin } from "./src/config/backend-origin";

const nextConfig: NextConfig = {
  experimental: { agentFeedback: true, proxyClientMaxBodySize: "26mb" },
  cacheComponents: true,
  poweredByHeader: false,
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          { key: "Content-Security-Policy", value: "frame-ancestors 'none'; base-uri 'self'; form-action 'self'" },
          { key: "X-Frame-Options", value: "DENY" },
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Referrer-Policy", value: "no-referrer" },
        ],
      },
    ];
  },
  partialPrefetching: true,
  async rewrites() {
    return [
      ...["auth", "catalog", "audit-logs", "chat"].map((namespace) => ({
        source: `/api/${namespace}/:path*`,
        destination: `${backendOrigin()}/api/${namespace}/:path*`,
      })),
    ];
  },
};

export default nextConfig;
