import type { MetadataRoute } from "next";
import { cacheLife, cacheTag } from "next/cache";

import { routing } from "@/i18n/routing";
import { getProductSlugs } from "@/lib/data/catalog";
import { TAGS } from "@/lib/data/tags";
import { STATIC_SITEMAP_PATHS } from "@/lib/seo/sitemap-paths";
import { languageAlternates, localeUrl } from "@/lib/seo/urls";

/**
 * Both locales of every indexable page, each with its hreflang alternates. Only products
 * carry lastmod: static pages have no trustworthy change date, so none is invented.
 */
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  "use cache";
  cacheLife("hours");
  cacheTag(TAGS.catalog);

  const products = await getProductSlugs();
  const entries = [
    ...STATIC_SITEMAP_PATHS.map((href) => ({ href, lastModified: undefined })),
    ...products.map((p) => ({ href: `/shop/${p.slug}`, lastModified: p.updatedAt })),
  ];

  return entries.flatMap(({ href, lastModified }) =>
    routing.locales.map((locale) => ({
      url: localeUrl(href, locale),
      ...(lastModified ? { lastModified } : {}),
      alternates: { languages: languageAlternates(href) },
    })),
  );
}
