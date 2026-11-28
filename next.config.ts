import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  /* config options here */
  experimental: {
    agentFeedback: true,
  },
  cacheComponents: true,
  partialPrefetching: true,
  outputFileTracingIncludes: {
    "/api/arsenic/chat": [
      "./backend/data/arsenic_dataset.csv",
      "./backend/data/station_registry.csv",
      "./backend/data/source_inventory.csv",
    ],
  },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
  allowedDevOrigins: ["educational-marks-found-headlines.trycloudflare.com"],
};

export default nextConfig;
