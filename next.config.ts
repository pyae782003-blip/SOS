import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  serverExternalPackages: ["node:sqlite", "pg", "@netlify/database"],
  webpack: (config, { isServer }) => {
    if (isServer) {
      const existing = config.externals || [];
      config.externals = [
        ...(Array.isArray(existing) ? existing : [existing]),
        ({ request }: { request?: string }, callback: (err?: Error | null, result?: string) => void) => {
          if (request === "node:sqlite") {
            return callback(null, "commonjs node:sqlite");
          }
          callback();
        },
      ];
    }
    return config;
  },
};

export default nextConfig;
