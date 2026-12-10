import type { NextConfig } from "next";
import createNextIntlPlugin from "next-intl/plugin";

// Validate env vars at boot (dev, build, start).
import "./lib/env";

const nextConfig: NextConfig = {
  cacheComponents: true,
  partialPrefetching: true,
  // proxy.ts handles trailing slashes itself, after legacy redirects (one hop for "/old-page/").
  skipTrailingSlashRedirect: true,
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

const withNextIntl = createNextIntlPlugin();

export default withNextIntl(nextConfig);
