import type { Metadata } from "next";
import { getLocale } from "next-intl/server";

import type { Locale } from "@/i18n/routing";
import { BRAND } from "@/lib/brand";

import { OG_SIZE } from "./og-size";
import { absoluteUrl, languageAlternates, localeUrl } from "./urls";

const OG_LOCALE: Record<Locale, string> = { ar: "ar_SA", en: "en_US" };

export type PageMetaInput = {
  /** Internal href without the locale prefix, e.g. "/shop/bls-kit". */
  href: string;
  title: string;
  description?: string;
  /** Use the title as-is instead of the "{title} | BRAND" template (home page). */
  absoluteTitle?: boolean;
  /** Utility pages (cart, checkout, auth, share pages): never indexed, no hreflang. */
  noindex?: boolean;
  ogType?: "website" | "article";
  /** The route has its own opengraph-image file: don't reference the default card. */
  ownImage?: boolean;
};

/**
 * Per-page metadata (§9): title, description, canonical, hreflang (ar/en + x-default → ar),
 * Open Graph and Twitter.
 *
 * A page-level `openGraph` replaces the layout's, image included, so the default card
 * (app/[locale]/opengraph-image.tsx) is referenced explicitly. A route with its own
 * opengraph-image file must pass `ownImage`, or this default would replace its card.
 */
export async function pageMetadata(input: PageMetaInput): Promise<Metadata> {
  const locale = (await getLocale()) as Locale;
  const brand = BRAND[locale];
  const url = localeUrl(input.href, locale);
  const defaultImage = {
    url: absoluteUrl(`/${locale}/opengraph-image`),
    width: OG_SIZE.width,
    height: OG_SIZE.height,
    alt: brand,
  };
  const fullTitle = input.absoluteTitle ? input.title : `${input.title} | ${brand}`;

  if (input.noindex) {
    return {
      title: input.absoluteTitle ? { absolute: input.title } : input.title,
      description: input.description,
      robots: { index: false, follow: false },
    };
  }

  return {
    title: input.absoluteTitle ? { absolute: input.title } : input.title,
    description: input.description,
    alternates: { canonical: url, languages: languageAlternates(input.href) },
    openGraph: {
      type: input.ogType ?? "website",
      url,
      siteName: brand,
      locale: OG_LOCALE[locale],
      alternateLocale: Object.entries(OG_LOCALE)
        .filter(([l]) => l !== locale)
        .map(([, v]) => v),
      title: fullTitle,
      description: input.description,
      ...(input.ownImage ? {} : { images: [defaultImage] }),
    },
    twitter: {
      card: "summary_large_image",
      title: fullTitle,
      description: input.description,
      ...(input.ownImage ? {} : { images: [defaultImage] }),
    },
  };
}
