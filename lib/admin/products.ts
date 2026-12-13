import "server-only";

import { asc, count, eq, inArray, sql } from "drizzle-orm";
import { revalidateTag, updateTag } from "next/cache";
import type { z } from "zod";

import { db } from "@/db";
import {
  categories,
  downloadGrants,
  orderItems,
  productContents,
  productFaqs,
  productFiles,
  products,
  productVideos,
  redirects,
} from "@/db/schema";
import { type Executor, affectedRows, isDuplicateKey } from "@/db/tx";
import { TAGS } from "@/lib/data/tags";
import { invalidateRedirects } from "@/lib/redirects/store";
import { deleteObject } from "@/lib/storage/r2";
import type {
  categorySchema,
  contentItemSchema,
  faqItemSchema,
  newProductSchema,
  productSchema,
  videoItemSchema,
} from "@/lib/validation/admin/product";

import { type AdminContext, AdminError } from "./action";
import { audit, diffOf } from "./audit";

/**
 * Catalogue writes for the admin (§8 Products, Categories). Each runs in a transaction with its
 * audit row, then refreshes the public pages that show it.
 */
const LOCALES = ["ar", "en"] as const;

function refreshCatalog(...slugs: string[]) {
  updateTag(TAGS.catalog);
  for (const slug of slugs) updateTag(TAGS.product(slug));
}

/** Same, from a context where updateTag is not allowed (route handlers). */
export function refreshCatalogStale(...slugs: string[]) {
  revalidateTag(TAGS.catalog, "max");
  for (const slug of slugs) revalidateTag(TAGS.product(slug), "max");
}

async function slugTaken(tx: Executor, slug: string, exceptId?: string) {
  const [row] = await tx
    .select({ id: products.id })
    .from(products)
    .where(eq(products.slug, slug))
    .limit(1);
  return Boolean(row && row.id !== exceptId);
}

export async function createProduct(
  input: z.output<typeof newProductSchema>,
  ctx: AdminContext,
): Promise<{ id: string }> {
  const id = crypto.randomUUID();
  await db.transaction(async (tx) => {
    if (await slugTaken(tx, input.slug)) throw new AdminError("slugTaken", { slug: ["taken"] });
    await tx.insert(products).values({
      id,
      slug: input.slug,
      type: input.type,
      categoryId: input.categoryId,
      titleAr: input.titleAr,
      regularPrice: 0,
      status: "draft",
    });
    await audit(tx, ctx, {
      action: "product.create",
      entity: "product",
      entityId: id,
      diff: input,
    });
  });
  refreshCatalog();
  return { id };
}

export async function updateProduct(input: z.output<typeof productSchema>, ctx: AdminContext) {
  const { id, loadedAt, ...values } = input;
  const result = await db.transaction(async (tx) => {
    const [before] = await tx.select().from(products).where(eq(products.id, id)).for("update");
    if (!before) throw new AdminError("notFound");
    if (before.updatedAt.toISOString() !== new Date(loadedAt).toISOString()) {
      throw new AdminError("conflict");
    }
    if (values.slug !== before.slug && (await slugTaken(tx, values.slug, id))) {
      throw new AdminError("slugTaken", { slug: ["taken"] });
    }
    const updatedAt = new Date();
    await tx
      .update(products)
      .set({ ...values, updatedAt })
      .where(eq(products.id, id));
    if (values.slug !== before.slug) await redirectSlug(tx, before.slug, values.slug);
    const diff = diffOf(before, values);
    // Descriptions are large: record that they changed, not their contents.
    for (const key of ["descriptionAr", "descriptionEn"] as const) {
      if (diff[key]) diff[key] = ["…", "…"];
    }
    await audit(tx, ctx, { action: "product.update", entity: "product", entityId: id, diff });
    return { before, updatedAt };
  });
  if (values.slug !== result.before.slug) invalidateRedirects();
  refreshCatalog(result.before.slug, values.slug);
  return { updatedAt: result.updatedAt.toISOString(), slug: values.slug };
}

/**
 * A renamed product keeps its old links working: /ar|en/shop/old → new (301). Existing
 * redirects that pointed at the old URL are re-pointed (no chains), and a redirect away from
 * the new URL (left by an earlier rename back) is removed (no loops).
 */
async function redirectSlug(tx: Executor, oldSlug: string, newSlug: string) {
  for (const locale of LOCALES) {
    const from = `/${locale}/shop/${oldSlug}`;
    const to = `/${locale}/shop/${newSlug}`;
    await tx.delete(redirects).where(eq(redirects.fromPath, to));
    await tx.update(redirects).set({ toPath: to }).where(eq(redirects.toPath, from));
    await tx
      .insert(redirects)
      .values({ fromPath: from, toPath: to, code: 301 })
      .onDuplicateKeyUpdate({ set: { toPath: to, code: 301 } });
  }
}

export async function setProductStatus(
  id: string,
  status: "draft" | "published" | "archived",
  ctx: AdminContext,
) {
  const slug = await db.transaction(async (tx) => {
    const [row] = await tx
      .select({ slug: products.slug, status: products.status })
      .from(products)
      .where(eq(products.id, id));
    if (!row) throw new AdminError("notFound");
    await tx.update(products).set({ status }).where(eq(products.id, id));
    await audit(tx, ctx, {
      action: "product.status",
      entity: "product",
      entityId: id,
      diff: { status: [row.status, status] },
    });
    return row.slug;
  });
  refreshCatalog(slug);
}

export async function setProductFeatured(id: string, isFeatured: boolean, ctx: AdminContext) {
  const slug = await db.transaction(async (tx) => {
    const [row] = await tx
      .select({ slug: products.slug, isFeatured: products.isFeatured })
      .from(products)
      .where(eq(products.id, id));
    if (!row) throw new AdminError("notFound");
    await tx.update(products).set({ isFeatured }).where(eq(products.id, id));
    await audit(tx, ctx, {
      action: "product.featured",
      entity: "product",
      entityId: id,
      diff: { isFeatured: [row.isFeatured, isFeatured] },
    });
    return row.slug;
  });
  refreshCatalog(slug);
}

/** Copies a product with its bag contents, FAQs and videos as a new draft. Files are not copied. */
export async function duplicateProduct(id: string, ctx: AdminContext): Promise<{ id: string }> {
  const newId = crypto.randomUUID();
  await db.transaction(async (tx) => {
    const [source] = await tx.select().from(products).where(eq(products.id, id));
    if (!source) throw new AdminError("notFound");
    let slug = `${source.slug}-copy`.slice(0, 115);
    for (let n = 2; await slugTaken(tx, slug); n++) slug = `${source.slug.slice(0, 110)}-copy-${n}`;
    const rest: Partial<typeof source> = { ...source };
    delete rest.id;
    delete rest.createdAt;
    delete rest.updatedAt;
    await tx.insert(products).values({
      ...(rest as Omit<typeof source, "id" | "createdAt" | "updatedAt">),
      id: newId,
      slug,
      status: "draft",
      isFeatured: false,
    });
    const [contents, faqs, videos] = await Promise.all([
      tx.select().from(productContents).where(eq(productContents.productId, id)),
      tx.select().from(productFaqs).where(eq(productFaqs.productId, id)),
      tx.select().from(productVideos).where(eq(productVideos.productId, id)),
    ]);
    const fresh = <T extends { id: string; productId: string }>(rows: T[]) =>
      rows.map((r) => ({ ...r, id: crypto.randomUUID(), productId: newId }));
    if (contents.length) await tx.insert(productContents).values(fresh(contents));
    if (faqs.length) await tx.insert(productFaqs).values(fresh(faqs));
    if (videos.length) await tx.insert(productVideos).values(fresh(videos));
    await audit(tx, ctx, {
      action: "product.duplicate",
      entity: "product",
      entityId: newId,
      diff: { from: id },
    });
  });
  refreshCatalog();
  return { id: newId };
}

/**
 * Hard delete, only for a draft that was never ordered. Anything sold is archived instead, so
 * orders, grants and customers' downloads keep working.
 */
export async function deleteProduct(id: string, ctx: AdminContext) {
  const keys = await db.transaction(async (tx) => {
    const [row] = await tx
      .select({ slug: products.slug, status: products.status, titleAr: products.titleAr })
      .from(products)
      .where(eq(products.id, id))
      .for("update");
    if (!row) throw new AdminError("notFound");
    const [ordered] = await tx
      .select({ n: count() })
      .from(orderItems)
      .where(eq(orderItems.productId, id));
    if (row.status !== "draft" || (ordered?.n ?? 0) > 0) throw new AdminError("inUse");
    const files = await tx
      .select({ key: productFiles.r2Key })
      .from(productFiles)
      .where(eq(productFiles.productId, id));
    await tx.delete(products).where(eq(products.id, id)); // contents, faqs, videos, files cascade
    await audit(tx, ctx, {
      action: "product.delete",
      entity: "product",
      entityId: id,
      diff: { slug: row.slug, titleAr: row.titleAr },
    });
    return files.map((f) => f.key);
  });
  // Storage is cleaned after the commit; a failure only leaves an orphan object.
  await Promise.allSettled(keys.map((key) => deleteObject(key)));
  refreshCatalog();
}

async function productSlug(tx: Executor, productId: string) {
  const [row] = await tx
    .select({ slug: products.slug })
    .from(products)
    .where(eq(products.id, productId))
    .for("update");
  if (!row) throw new AdminError("notFound");
  return row.slug;
}

/** Replaces a product's list (bag contents / FAQs / videos); order in the array is the sort. */
async function replaceList<T>(
  productId: string,
  items: T[],
  ctx: AdminContext,
  action: string,
  write: (tx: Executor, rows: (T & { sort: number })[]) => Promise<void>,
) {
  const slug = await db.transaction(async (tx) => {
    const slug = await productSlug(tx, productId);
    await write(
      tx,
      items.map((item, sort) => ({ ...item, sort })),
    );
    await audit(tx, ctx, {
      action,
      entity: "product",
      entityId: productId,
      diff: { count: items.length },
    });
    await tx.update(products).set({ updatedAt: new Date() }).where(eq(products.id, productId));
    return slug;
  });
  refreshCatalog(slug);
}

export function saveContents(
  productId: string,
  items: z.output<typeof contentItemSchema>[],
  ctx: AdminContext,
) {
  return replaceList(productId, items, ctx, "product.contents", async (tx, rows) => {
    await tx.delete(productContents).where(eq(productContents.productId, productId));
    if (rows.length)
      await tx.insert(productContents).values(rows.map((r) => ({ ...r, productId })));
  });
}

export function saveFaqs(
  productId: string,
  items: z.output<typeof faqItemSchema>[],
  ctx: AdminContext,
) {
  return replaceList(productId, items, ctx, "product.faqs", async (tx, rows) => {
    await tx.delete(productFaqs).where(eq(productFaqs.productId, productId));
    if (rows.length) await tx.insert(productFaqs).values(rows.map((r) => ({ ...r, productId })));
  });
}

export function saveVideos(
  productId: string,
  items: z.output<typeof videoItemSchema>[],
  ctx: AdminContext,
) {
  return replaceList(productId, items, ctx, "product.videos", async (tx, rows) => {
    await tx.delete(productVideos).where(eq(productVideos.productId, productId));
    if (rows.length) {
      await tx.insert(productVideos).values(
        rows.map(({ durationMinutes, ...r }) => ({
          ...r,
          productId,
          durationSeconds: durationMinutes === null ? null : durationMinutes * 60,
        })),
      );
    }
  });
}

/**
 * Removes a deliverable version. Refused while a customer holds a grant on it: their download
 * must keep working (upload a new version instead; new orders get the latest).
 */
export async function deleteProductFile(fileId: string, ctx: AdminContext) {
  const key = await db.transaction(async (tx) => {
    const [file] = await tx
      .select()
      .from(productFiles)
      .where(eq(productFiles.id, fileId))
      .for("update");
    if (!file) throw new AdminError("notFound");
    const [granted] = await tx
      .select({ n: count() })
      .from(downloadGrants)
      .where(eq(downloadGrants.productFileId, fileId));
    if ((granted?.n ?? 0) > 0) throw new AdminError("inUse");
    await tx.delete(productFiles).where(eq(productFiles.id, fileId));
    await audit(tx, ctx, {
      action: "product.file_delete",
      entity: "product",
      entityId: file.productId,
      diff: { file: file.filename, version: file.version },
    });
    return file.r2Key;
  });
  await deleteObject(key).catch((error) => console.error("[admin] orphan object", key, error));
}

// ── Categories ──

export async function saveCategory(input: z.output<typeof categorySchema>, ctx: AdminContext) {
  const { id, ...values } = input;
  try {
    const savedId = await db.transaction(async (tx) => {
      if (id) {
        const [before] = await tx.select().from(categories).where(eq(categories.id, id));
        if (!before) throw new AdminError("notFound");
        await tx.update(categories).set(values).where(eq(categories.id, id));
        await audit(tx, ctx, {
          action: "category.update",
          entity: "category",
          entityId: id,
          diff: diffOf(before, values),
        });
        return id;
      }
      const [last] = await tx
        .select({ sort: sql<number>`COALESCE(MAX(${categories.sort}), -1)`.mapWith(Number) })
        .from(categories);
      const newId = crypto.randomUUID();
      await tx.insert(categories).values({ ...values, id: newId, sort: (last?.sort ?? -1) + 1 });
      await audit(tx, ctx, {
        action: "category.create",
        entity: "category",
        entityId: newId,
        diff: values,
      });
      return newId;
    });
    refreshCatalog();
    return { id: savedId };
  } catch (error) {
    if (isDuplicateKey(error)) throw new AdminError("slugTaken", { slug: ["taken"] });
    throw error;
  }
}

export async function reorderCategories(ids: string[], ctx: AdminContext) {
  await db.transaction(async (tx) => {
    const rows = await tx
      .select({ id: categories.id })
      .from(categories)
      .where(inArray(categories.id, ids));
    if (rows.length !== ids.length) throw new AdminError("conflict");
    for (const [sort, id] of ids.entries()) {
      await tx.update(categories).set({ sort }).where(eq(categories.id, id));
    }
    await audit(tx, ctx, { action: "category.reorder", entity: "category", diff: { ids } });
  });
  refreshCatalog();
}

export async function deleteCategory(id: string, ctx: AdminContext) {
  await db.transaction(async (tx) => {
    const [used] = await tx
      .select({ n: count() })
      .from(products)
      .where(eq(products.categoryId, id));
    if ((used?.n ?? 0) > 0) throw new AdminError("inUse");
    const result = await tx.delete(categories).where(eq(categories.id, id));
    if (affectedRows(result) === 0) throw new AdminError("notFound");
    await audit(tx, ctx, { action: "category.delete", entity: "category", entityId: id });
  });
  refreshCatalog();
}

export async function categoryOptions() {
  return db
    .select({ id: categories.id, nameAr: categories.nameAr, family: categories.family })
    .from(categories)
    .orderBy(asc(categories.sort), asc(categories.nameAr));
}
