import type { MetadataRoute } from "next";

import { env } from "@/lib/env";
import { ROBOTS_DISALLOW } from "@/lib/seo/sitemap-paths";
import { absoluteUrl } from "@/lib/seo/urls";

/** Crawl rules (§9). Everything is disallowed unless ALLOW_INDEXING=1 (live site only). */
export default function robots(): MetadataRoute.Robots {
  if (env.ALLOW_INDEXING !== "1") {
    return { rules: { userAgent: "*", disallow: "/" } };
  }
  return {
    rules: { userAgent: "*", allow: "/", disallow: ROBOTS_DISALLOW },
    sitemap: absoluteUrl("/sitemap.xml"),
  };
}
