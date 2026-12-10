import { hasLocale } from "next-intl";
import { getTranslations } from "next-intl/server";

import { routing } from "@/i18n/routing";
import { BRAND } from "@/lib/brand";
import { parseShareRate, zoneOf } from "@/lib/cpr/rate";
import { OG_CONTENT_TYPE, OG_SIZE, renderOgCard } from "@/lib/seo/og";

export const size = OG_SIZE;
export const contentType = OG_CONTENT_TYPE;
export const alt = BRAND.ar;

/** CPR result card: the rate in monitor digits (Western, like a real device) and its zone. */
export default async function Image({
  params,
}: {
  params: Promise<{ locale: string; rate: string }>;
}) {
  const { locale: raw, rate: segment } = await params;
  const locale = hasLocale(routing.locales, raw) ? raw : routing.defaultLocale;
  const rate = parseShareRate(segment);
  const [t, cpr] = await Promise.all([
    getTranslations({ locale, namespace: "Rhythm" }),
    getTranslations({ locale, namespace: "Cpr" }),
  ]);
  if (rate === null) return renderOgCard({ locale, title: t("title") });
  return renderOgCard({
    locale,
    eyebrow: t("eyebrow"),
    metric: { value: String(rate), unit: t("unit") },
    title: cpr(`zones.${zoneOf(rate)}`),
  });
}
