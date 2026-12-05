import type { NextConfig } from "next";

import { backendOrigin } from "./src/config/backend-origin";

const nextConfig: NextConfig = {
  experimental: { agentFeedback: true },
  cacheComponents: true,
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
