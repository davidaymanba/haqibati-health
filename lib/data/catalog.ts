import "server-only";

import { and, asc, desc, eq, like, ne, or, sql } from "drizzle-orm";
import { cacheLife, cacheTag } from "next/cache";
import { draftMode } from "next/headers";

import { db } from "@/db";
import { categories, productContents, productFaqs, products } from "@/db/schema";
import type { CATEGORY_FAMILIES } from "@/db/schema/catalog";
import { likePattern, type ShopFilters } from "@/lib/catalog/filters";

import { TAGS } from "./tags";

/**
 * Catalog reads. Rows stay bilingual (`titleAr` / `titleEn`): pages localize them with
 * `pick()`, so one cache entry serves both locales. Published products only.
 */

const cardColumns = {
  id: products.id,
  slug: products.slug,
  type: products.type,
  level: products.level,
  titleAr: products.titleAr,
  titleEn: products.titleEn,
  shortDescAr: products.shortDescAr,
  shortDescEn: products.shortDescEn,
  regularPrice: products.regularPrice,
  salePrice: products.salePrice,
  isFeatured: products.isFeatured,
  categorySlug: categories.slug,
  family: categories.family,
  categoryNameAr: categories.nameAr,
  categoryNameEn: categories.nameEn,
} as const;

export type ProductCardData = {
  id: string;
  slug: string;
  type: (typeof products.$inferSelect)["type"];
  level: (typeof products.$inferSelect)["level"];
  titleAr: string;
  titleEn: string | null;
  shortDescAr: string | null;
  shortDescEn: string | null;
  regularPrice: number;
  salePrice: number | null;
  isFeatured: boolean;
  categorySlug: string;
  family: (typeof CATEGORY_FAMILIES)[number];
  categoryNameAr: string;
  categoryNameEn: string | null;
};

const effectivePrice = sql`coalesce(${products.salePrice}, ${products.regularPrice})`;

export async function getCategories() {
  "use cache";
  cacheLife("hours");
  cacheTag(TAGS.catalog);
  return db.select().from(categories).orderBy(asc(categories.sort));
}

export async function getProducts(
  filters: ShopFilters & {
    featured?: boolean;
    limit?: number;
    type?: ProductCardData["type"];
  } = {},
): Promise<ProductCardData[]> {
  "use cache";
  cacheLife("hours");
  cacheTag(TAGS.catalog);

  const where = [eq(products.status, "published")];
  if (filters.family) where.push(eq(categories.family, filters.family));
  if (filters.level) where.push(eq(products.level, filters.level));
  if (filters.type) where.push(eq(products.type, filters.type));
  if (filters.featured) where.push(eq(products.isFeatured, true));
  if (filters.q) {
    const pattern = likePattern(filters.q);
    where.push(or(like(products.titleAr, pattern), like(products.titleEn, pattern))!);
  }

  const order = {
    featured: [desc(products.isFeatured), asc(products.sort), asc(products.titleAr)],
    "price-asc": [asc(effectivePrice), asc(products.sort)],
    "price-desc": [desc(effectivePrice), asc(products.sort)],
    newest: [desc(products.createdAt), asc(products.sort)],
  }[filters.sort ?? "featured"];

  const query = db
    .select(cardColumns)
    .from(products)
    .innerJoin(categories, eq(products.categoryId, categories.id))
    .where(and(...where))
    .orderBy(...order);
  return filters.limit ? query.limit(filters.limit) : query;
}

/** Products for the home page: the owner's featured picks, else the first kits in shop order. */
export async function getHomeProducts(limit = 4): Promise<ProductCardData[]> {
  "use cache";
  cacheLife("hours");
  cacheTag(TAGS.catalog);
  const featured = await getProducts({ featured: true, limit });
  return featured.length > 0 ? featured : getProducts({ type: "kit", limit });
}

export async function getProduct(slug: string) {
  "use cache";
  cacheLife("hours");
  cacheTag(TAGS.catalog, TAGS.product(slug));
  // Staff preview (/api/admin/preview turns Draft Mode on): drafts show too, and Next skips the
  // cache for this call. The bypass cookie is set only after a staff check.
  const { isEnabled: preview } = await draftMode();

  const [row] = await db
    .select({
      ...cardColumns,
      descriptionAr: products.descriptionAr,
      descriptionEn: products.descriptionEn,
      audienceAr: products.audienceAr,
      audienceEn: products.audienceEn,
      seoTitleAr: products.seoTitleAr,
      seoTitleEn: products.seoTitleEn,
      seoDescriptionAr: products.seoDescriptionAr,
      seoDescriptionEn: products.seoDescriptionEn,
      ogImage: products.ogImage,
      updatedAt: products.updatedAt,
    })
    .from(products)
    .innerJoin(categories, eq(products.categoryId, categories.id))
    .where(
      and(
        eq(products.slug, slug),
        preview ? ne(products.status, "archived") : eq(products.status, "published"),
      ),
    )
    .limit(1);
  if (!row) return null;

  const [contents, faqs] = await Promise.all([
    db
      .select()
      .from(productContents)
      .where(eq(productContents.productId, row.id))
      .orderBy(asc(productContents.sort)),
    db
      .select()
      .from(productFaqs)
      .where(eq(productFaqs.productId, row.id))
      .orderBy(asc(productFaqs.sort)),
  ]);
  return { ...row, contents, faqs };
}

export type ProductDetail = NonNullable<Awaited<ReturnType<typeof getProduct>>>;

export async function getRelatedProducts(
  product: Pick<ProductCardData, "id" | "family">,
  limit = 3,
): Promise<ProductCardData[]> {
  "use cache";
  cacheLife("hours");
  cacheTag(TAGS.catalog);
  return db
    .select(cardColumns)
    .from(products)
    .innerJoin(categories, eq(products.categoryId, categories.id))
    .where(
      and(
        eq(products.status, "published"),
        eq(categories.family, product.family),
        ne(products.id, product.id),
      ),
    )
    .orderBy(desc(products.isFeatured), asc(products.sort))
    .limit(limit);
}

/** Slugs + last change, for generateStaticParams and the sitemap. */
export async function getProductSlugs() {
  "use cache";
  cacheLife("hours");
  cacheTag(TAGS.catalog);
  return db
    .select({ slug: products.slug, updatedAt: products.updatedAt })
    .from(products)
    .where(eq(products.status, "published"))
    .orderBy(asc(products.sort));
}
