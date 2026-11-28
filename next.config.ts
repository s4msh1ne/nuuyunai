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
      "./arsenic_dataset/arsenic_dataset.csv",
      "./arsenic_dataset/station_registry.csv",
      "./arsenic_dataset/source_inventory.csv",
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
