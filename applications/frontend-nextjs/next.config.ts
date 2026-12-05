import type { NextConfig } from "next";

import { backendOrigin } from "./src/config/backend-origin";

const nextConfig: NextConfig = {
  experimental: { agentFeedback: true },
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
      {
        source: "/api/auth/:path*",
        destination: `${backendOrigin()}/api/auth/:path*`,
      },
    ];
  },
};

export default nextConfig;
