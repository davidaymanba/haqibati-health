import { hasLocale } from "next-intl";
import { getTranslations } from "next-intl/server";

import { routing } from "@/i18n/routing";
import { BRAND } from "@/lib/brand";
import { priceView } from "@/lib/catalog/price";
import { getProduct } from "@/lib/data/catalog";
import { localized } from "@/lib/i18n/pick";
import { formatSarAmount } from "@/lib/money";
import { OG_CONTENT_TYPE, OG_SIZE, renderOgCard } from "@/lib/seo/og";

export const size = OG_SIZE;
export const contentType = OG_CONTENT_TYPE;
export const alt = BRAND.ar;

/** Product share card: category, title and the real price (no compare-at, §10). */
export default async function Image({
  params,
}: {
  params: Promise<{ locale: string; slug: string }>;
}) {
  const { locale: raw, slug } = await params;
  const locale = hasLocale(routing.locales, raw) ? raw : routing.defaultLocale;
  const [product, catalog] = await Promise.all([
    getProduct(slug),
    getTranslations({ locale, namespace: "Catalog" }),
  ]);
  if (!product) {
    return renderOgCard({ locale, title: BRAND[locale] });
  }
  const price = priceView(product, locale);
  return renderOgCard({
    locale,
    eyebrow: localized(
      { categoryNameAr: product.categoryNameAr, categoryNameEn: product.categoryNameEn },
      "categoryName",
      locale,
    ),
    title: localized(product, "title", locale),
    subtitle:
      price.kind === "free"
        ? catalog("free")
        : catalog("ogPrice", { amount: formatSarAmount(price.amount, locale) }),
  });
}
