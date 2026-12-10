import { getPathname } from "@/i18n/navigation";
import { type Locale, routing } from "@/i18n/routing";
import { publicEnv } from "@/lib/public-env";

/** Absolute URL on the site origin (NEXT_PUBLIC_SITE_URL), for canonical links, sitemaps and JSON-LD. */
export function absoluteUrl(path: string): string {
  return new URL(path, publicEnv.NEXT_PUBLIC_SITE_URL).toString();
}

/** Absolute URL of an internal href in a locale, e.g. ("/shop", "en") → https://…/en/shop. */
export function localeUrl(href: string, locale: Locale): string {
  return absoluteUrl(getPathname({ href, locale }));
}

/** hreflang map for an internal href: every locale plus x-default → Arabic (the source language). */
export function languageAlternates(href: string): Record<string, string> {
  const languages: Record<string, string> = {};
  for (const locale of routing.locales) languages[locale] = localeUrl(href, locale);
  languages["x-default"] = localeUrl(href, routing.defaultLocale);
  return languages;
}
