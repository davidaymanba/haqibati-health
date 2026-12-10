import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { Suspense } from "react";

import { ProductGrid } from "@/components/site/catalog/product-card";
import { ShopFiltersForm } from "@/components/site/catalog/shop-filters";
import { Section } from "@/components/site/section";
import { parseShopFilters } from "@/lib/catalog/filters";
import { getProducts } from "@/lib/data/catalog";
import { pageMetadata } from "@/lib/seo/metadata";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("Shop");
  return pageMetadata({ href: "/shop", title: t("title"), description: t("metaDescription") });
}

async function ShopResults({
  searchParams,
}: {
  searchParams: PageProps<"/[locale]/shop">["searchParams"];
}) {
  const filters = parseShopFilters(await searchParams);
  const [t, products] = await Promise.all([getTranslations("Shop"), getProducts(filters)]);
  return (
    <div className="space-y-8">
      <ShopFiltersForm filters={filters} />
      <p role="status" className="text-sm text-muted">
        {t("count", { count: products.length })}
      </p>
      {products.length > 0 ? (
        <ProductGrid products={products} headingLevel="h2" />
      ) : (
        <p className="rounded-2xl border border-dashed border-line p-10 text-center text-muted">
          {t("empty")}
        </p>
      )}
    </div>
  );
}

export default async function ShopPage({ searchParams }: PageProps<"/[locale]/shop">) {
  const t = await getTranslations("Shop");
  return (
    <Section title={t("title")} intro={t("intro")} headingLevel="h1">
      {/* The fallback reserves about a screen of height so the footer does not jump (CLS). */}
      <Suspense
        fallback={
          <p className="min-h-[100svh] py-24 text-center text-sm text-muted">{t("loading")}</p>
        }
      >
        <ShopResults searchParams={searchParams} />
      </Suspense>
    </Section>
  );
}
