import "server-only";

import { and, asc, count, desc, eq, like, or, type SQL, sql } from "drizzle-orm";
import { z } from "zod";

import { db } from "@/db";
import {
  categories,
  downloadGrants,
  productContents,
  productFaqs,
  productFiles,
  products,
  productVideos,
} from "@/db/schema";
import { PRODUCT_STATUSES, PRODUCT_TYPES } from "@/db/schema/enums";

import { PAGE_SIZE, likeTerm, parseList } from "../pagination";

export const productFilters = z.object({
  type: z.enum(PRODUCT_TYPES).optional().catch(undefined),
  status: z.enum(PRODUCT_STATUSES).optional().catch(undefined),
  category: z.uuid().optional().catch(undefined),
  missing: z.literal("1").optional().catch(undefined),
});

const missingTranslation = sql<boolean>`(${products.titleEn} IS NULL OR ${products.titleEn} = '')`;

export async function listProducts(raw: Record<string, string | string[] | undefined>) {
  const params = parseList(raw, productFilters);
  const where: SQL[] = [];
  if (params.q) {
    const term = likeTerm(params.q);
    where.push(
      or(like(products.titleAr, term), like(products.titleEn, term), like(products.slug, term))!,
    );
  }
  if (params.type) where.push(eq(products.type, params.type));
  if (params.status) where.push(eq(products.status, params.status));
  if (params.category) where.push(eq(products.categoryId, params.category));
  if (params.missing) where.push(missingTranslation);
  const filter = where.length ? and(...where) : undefined;

  const [rows, [total]] = await Promise.all([
    db
      .select({
        id: products.id,
        slug: products.slug,
        titleAr: products.titleAr,
        type: products.type,
        status: products.status,
        isFeatured: products.isFeatured,
        regularPrice: products.regularPrice,
        salePrice: products.salePrice,
        category: categories.nameAr,
        missingTranslation: missingTranslation.mapWith(Boolean),
        files:
          sql<number>`(SELECT COUNT(*) FROM ${productFiles} WHERE ${productFiles.productId} = ${products.id})`.mapWith(
            Number,
          ),
        updatedAt: products.updatedAt,
      })
      .from(products)
      .innerJoin(categories, eq(categories.id, products.categoryId))
      .where(filter)
      .orderBy(desc(products.updatedAt))
      .limit(PAGE_SIZE)
      .offset(params.offset),
    db.select({ n: count() }).from(products).where(filter),
  ]);
  return { rows, total: total?.n ?? 0, params };
}

export async function getProductForEdit(id: string) {
  const [product] = await db.select().from(products).where(eq(products.id, id)).limit(1);
  if (!product) return null;
  const [contents, faqs, videos, files] = await Promise.all([
    db
      .select()
      .from(productContents)
      .where(eq(productContents.productId, id))
      .orderBy(asc(productContents.sort)),
    db
      .select()
      .from(productFaqs)
      .where(eq(productFaqs.productId, id))
      .orderBy(asc(productFaqs.sort)),
    db
      .select()
      .from(productVideos)
      .where(eq(productVideos.productId, id))
      .orderBy(asc(productVideos.sort)),
    db
      .select({
        id: productFiles.id,
        filename: productFiles.filename,
        size: productFiles.size,
        mime: productFiles.mime,
        version: productFiles.version,
        createdAt: productFiles.createdAt,
        grants:
          sql<number>`(SELECT COUNT(*) FROM ${downloadGrants} WHERE ${downloadGrants.productFileId} = ${productFiles.id})`.mapWith(
            Number,
          ),
      })
      .from(productFiles)
      .where(eq(productFiles.productId, id))
      .orderBy(asc(productFiles.filename), desc(productFiles.version)),
  ]);
  return { product, contents, faqs, videos, files };
}

export type ProductForEdit = NonNullable<Awaited<ReturnType<typeof getProductForEdit>>>;
