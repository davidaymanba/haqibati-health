import { hasLocale } from "next-intl";
import { getTranslations } from "next-intl/server";

import { routing } from "@/i18n/routing";
import { BRAND } from "@/lib/brand";
import { OG_CONTENT_TYPE, OG_SIZE, renderOgCard } from "@/lib/seo/og";

export const size = OG_SIZE;
export const contentType = OG_CONTENT_TYPE;
export const alt = BRAND.ar;

/** Default share card for every page that has no card of its own. */
export default async function Image({ params }: { params: Promise<{ locale: string }> }) {
  const { locale: raw } = await params;
  const locale = hasLocale(routing.locales, raw) ? raw : routing.defaultLocale;
  const [home, meta] = await Promise.all([
    getTranslations({ locale, namespace: "Home.hero" }),
    getTranslations({ locale, namespace: "Metadata" }),
  ]);
  return renderOgCard({ locale, title: home("title"), subtitle: meta("description") });
}
