import { getLocale, getTranslations } from "next-intl/server";

import { ProductGrid } from "@/components/site/catalog/product-card";
import { FaqList } from "@/components/site/faq-list";
import { Section } from "@/components/site/section";
import type { ProductCardData } from "@/lib/data/catalog";
import { getFaqs } from "@/lib/data/content";
import { localized } from "@/lib/i18n/pick";
import { pageMetadata } from "@/lib/seo/metadata";

export type FamilyKey = "questions" | "heartcode" | "trainers" | "jadah";

/** Shared template for the family landing pages (§5): hero, products, FAQ. */
export async function FamilyPage({
  page,
  products,
  extra,
}: {
  page: FamilyKey;
  products: ProductCardData[];
  /** Optional block under the intro (e.g. the free-quiz call to action). */
  extra?: React.ReactNode;
}) {
  const [t, locale, faqs] = await Promise.all([
    getTranslations("Families"),
    getLocale(),
    getFaqs(page),
  ]);
  return (
    <>
      <Section
        title={t(`${page}.title`)}
        intro={t(`${page}.intro`)}
        headingLevel="h1"
        className="pb-0 sm:pb-0"
      >
        {extra}
      </Section>
      <Section id="products" title={t("products")}>
        {products.length > 0 ? (
          <ProductGrid products={products} />
        ) : (
          <p className="rounded-2xl border border-dashed border-line p-10 text-center text-muted">
            {t("empty")}
          </p>
        )}
      </Section>
      {faqs.length > 0 ? (
        <Section id="faq" title={t("faq")}>
          <FaqList
            items={faqs.map((f) => ({
              q: localized(f, "q", locale),
              a: localized(f, "a", locale),
            }))}
          />
        </Section>
      ) : null}
    </>
  );
}

export async function familyMetadata(page: FamilyKey | "consultation") {
  const t = await getTranslations("Families");
  return pageMetadata({
    href: `/${page}`,
    title: t(`${page}.title`),
    description: t(`${page}.metaDescription`),
  });
}
