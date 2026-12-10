import type { Metadata } from "next";
import { getLocale, getTranslations } from "next-intl/server";
import { notFound } from "next/navigation";

import { BuyPanel } from "@/components/site/catalog/buy-panel";
import { OpenTheBag, type BagItem } from "@/components/site/catalog/open-the-bag";
import { ProductGrid } from "@/components/site/catalog/product-card";
import { Breadcrumbs } from "@/components/site/breadcrumbs";
import { FaqList } from "@/components/site/faq-list";
import { RichText } from "@/components/site/rich-text";
import { BRAND } from "@/lib/brand";
import { getProduct, getProductSlugs, getRelatedProducts } from "@/lib/data/catalog";
import { localized, pick } from "@/lib/i18n/pick";
import { pageMetadata } from "@/lib/seo/metadata";
import { productLd } from "@/lib/seo/jsonld";
import { JsonLd } from "@/components/seo/json-ld";

export async function generateStaticParams() {
  const slugs = await getProductSlugs();
  return slugs.map(({ slug }) => ({ slug }));
}

export async function generateMetadata({
  params,
}: PageProps<"/[locale]/shop/[slug]">): Promise<Metadata> {
  const { slug } = await params;
  const [product, locale, t] = await Promise.all([
    getProduct(slug),
    getLocale(),
    getTranslations("Product"),
  ]);
  if (!product) return {};
  const name = localized(product, "title", locale);
  const title = pick(product, "seoTitle", locale).value || name;
  // Until the owner writes SEO copy (CONTENT_TODO), a factual description from title + category.
  const description =
    pick(product, "seoDescription", locale).value ||
    localized(product, "shortDesc", locale) ||
    t("metaFallback", {
      title: name,
      category: localized(
        { categoryNameAr: product.categoryNameAr, categoryNameEn: product.categoryNameEn },
        "categoryName",
        locale,
      ),
      brand: BRAND[locale],
    });
  return pageMetadata({ href: `/shop/${slug}`, title, description, ownImage: true });
}

const ORG: Partial<Record<string, string>> = { aha: "AHA", sha: "SHA" };

/**
 * The whole page is URL data, so there is no App Shell worth sharing between products. The
 * route blocks instead (Next 16.3 `instant = false`): every known slug is prerendered, and its
 * content is in the initial HTML rather than a streamed boundary, which is better for LCP and
 * crawlers. Client navigations wait for the (prefetched, cached) payload.
 */
export const instant = false;

export default async function ProductPage({ params }: PageProps<"/[locale]/shop/[slug]">) {
  return <ProductContent params={params} />;
}

async function ProductContent({
  params,
}: {
  params: PageProps<"/[locale]/shop/[slug]">["params"];
}) {
  const { slug } = await params;
  const product = await getProduct(slug);
  if (!product) notFound();

  const locale = await getLocale();
  const [t, bag, catalog, shop, related] = await Promise.all([
    getTranslations("Product"),
    getTranslations("Bag"),
    getTranslations("Catalog"),
    getTranslations("Shop"),
    getRelatedProducts(product),
  ]);

  const title = localized(product, "title", locale);
  const shortDesc = localized(product, "shortDesc", locale);
  const audience = localized(product, "audience", locale);
  const description = localized(product, "description", locale);
  const org = ORG[product.family];
  const isKit = product.type === "kit";

  const items: BagItem[] = product.contents.map((c) => ({
    id: c.id,
    title: localized(c, "title", locale),
    kind: c.kind,
    kindLabel: bag(`kinds.${c.kind}`),
    countLabel: c.count ? bag(c.kind === "slides" ? "slides" : "pages", { count: c.count }) : null,
    previewImage: c.previewImage,
  }));

  return (
    <article>
      <JsonLd
        data={productLd(locale, {
          slug: product.slug,
          title,
          description: shortDesc || null,
          category: localized(
            { categoryNameAr: product.categoryNameAr, categoryNameEn: product.categoryNameEn },
            "categoryName",
            locale,
          ),
          regularPrice: product.regularPrice,
          salePrice: product.salePrice,
          image: product.ogImage,
        })}
      />
      <div className="mx-auto max-w-6xl space-y-6 px-6 pt-10 pb-12">
        <Breadcrumbs
          items={[
            { label: BRAND[locale], href: "/" },
            { label: shop("title"), href: "/shop" },
            {
              label: localized(
                { categoryNameAr: product.categoryNameAr, categoryNameEn: product.categoryNameEn },
                "categoryName",
                locale,
              ),
              href: `/shop?family=${product.family}`,
            },
            { label: title },
          ]}
        />
        <p dir="ltr" className="w-fit font-mono text-xs tracking-widest text-vital-green uppercase">
          {product.family} · {catalog(`types.${product.type}`)}
          {product.level ? ` · ${catalog(`levels.${product.level}`)}` : ""}
        </p>
        <h1 className="max-w-4xl text-3xl leading-tight font-bold text-balance sm:text-5xl">
          {title}
        </h1>
        {shortDesc ? (
          <p className="max-w-3xl text-lg leading-relaxed text-muted">{shortDesc}</p>
        ) : null}
        {!isKit ? (
          <div className="max-w-md">
            <BuyPanel product={product} />
          </div>
        ) : null}
      </div>

      {isKit ? (
        <OpenTheBag
          items={items}
          labels={{
            title: bag("title"),
            intro: bag("intro"),
            pending: bag("pending"),
            count: bag("items", { count: items.length }),
          }}
        >
          <BuyPanel product={product} />
        </OpenTheBag>
      ) : null}

      <div className="mx-auto grid max-w-6xl gap-12 px-6 py-16 lg:grid-cols-3">
        <div className="space-y-10 lg:col-span-2">
          <section aria-labelledby="about-title" className="space-y-4">
            <h2 id="about-title" className="text-2xl font-bold">
              {t("description")}
            </h2>
            {description?.content?.length ? (
              <RichText doc={description} />
            ) : (
              <p className="text-muted">{t("descriptionPending")}</p>
            )}
          </section>
          {audience ? (
            <section aria-labelledby="audience-title" className="space-y-4">
              <h2 id="audience-title" className="text-2xl font-bold">
                {t("audience")}
              </h2>
              <p className="leading-relaxed whitespace-pre-line text-muted">{audience}</p>
            </section>
          ) : null}
          {product.faqs.length > 0 ? (
            <section aria-labelledby="faq-title" className="space-y-4">
              <h2 id="faq-title" className="text-2xl font-bold">
                {catalog("faqTitle")}
              </h2>
              <FaqList
                items={product.faqs.map((f) => ({
                  q: localized(f, "q", locale),
                  a: localized(f, "a", locale),
                }))}
              />
            </section>
          ) : null}
        </div>

        <aside className="space-y-4 text-sm leading-relaxed">
          <div className="rounded-2xl border border-line bg-surface p-5">
            <h2 className="mb-2 font-semibold">{t("format")}</h2>
            <p className="text-muted">{t(`delivery.${product.type}`)}</p>
          </div>
          <div className="space-y-2 rounded-2xl border border-line p-5 text-muted">
            {org ? <p>{t("accreditation", { org, brand: BRAND[locale] })}</p> : null}
            {isKit ? <p>{t("certificates")}</p> : null}
            {product.family === "questions" ? <p>{t("practice")}</p> : null}
          </div>
        </aside>
      </div>

      {related.length > 0 ? (
        <section aria-labelledby="related-title" className="mx-auto max-w-6xl px-6 pb-8">
          <h2 id="related-title" className="mb-6 text-2xl font-bold">
            {t("related")}
          </h2>
          <ProductGrid products={related} />
        </section>
      ) : null}
    </article>
  );
}
