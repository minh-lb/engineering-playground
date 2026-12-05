import type { NextConfig } from "next";
import { backendOrigin } from "./app/_features/auth/backend-origin";

const nextConfig: NextConfig = {
  experimental: { agentFeedback: true },
  cacheComponents: true,
  partialPrefetching: true,
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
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
