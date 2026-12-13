import { and, eq } from "drizzle-orm";
import { afterAll, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("next/headers", async () => (await import("../helpers/admin")).mockModules().headers);
vi.mock("next/cache", async () => (await import("../helpers/admin")).mockModules().cache);
vi.mock("@/lib/auth/auth", async () => (await import("../helpers/admin")).mockModules().auth);

import { db, pool } from "@/db";
import {
  auditLog,
  categories,
  orderItems,
  orders,
  productContents,
  products,
  redirects,
} from "@/db/schema";
import {
  createProductAction,
  deleteCategoryAction,
  deleteProductAction,
  duplicateProductAction,
  saveCategoryAction,
  saveContentsAction,
  setProductStatusAction,
  updateProductAction,
} from "@/lib/actions/admin/products";
import type { ProductInput } from "@/lib/validation/admin/product";

import { cleanupAdminUsers, revalidated, signInAs, signOut } from "../helpers/admin";
import { cleanupFixtures, makeProduct } from "../helpers/commerce";

const created: string[] = [];
let categoryId: string;

async function newDraft(slug = `adm-${crypto.randomUUID().slice(0, 8)}`) {
  const result = await createProductAction({
    titleAr: "منتج تجريبي",
    slug,
    type: "kit",
    categoryId,
  });
  if (!result.ok) throw new Error(result.error);
  created.push(result.data.id);
  return { id: result.data.id, slug };
}

async function loaded(id: string) {
  const [row] = await db.select().from(products).where(eq(products.id, id));
  return row!;
}

function formOf(
  row: Awaited<ReturnType<typeof loaded>>,
  patch: Record<string, unknown> = {},
): ProductInput {
  return {
    id: row.id,
    slug: row.slug,
    type: row.type,
    level: "",
    categoryId: row.categoryId,
    titleAr: row.titleAr,
    titleEn: "",
    shortDescAr: "",
    shortDescEn: "",
    descriptionAr: null,
    descriptionEn: null,
    audienceAr: "",
    audienceEn: "",
    regularPrice: "199.50",
    salePrice: "",
    status: row.status,
    isFeatured: false,
    seoTitleAr: "",
    seoTitleEn: "",
    seoDescriptionAr: "",
    seoDescriptionEn: "",
    ogImage: "",
    loadedAt: row.updatedAt.toISOString(),
    ...patch,
  } as ProductInput;
}

beforeEach(async () => {
  signOut();
  revalidated.length = 0;
  if (!categoryId) {
    const [cat] = await db
      .select({ id: categories.id })
      .from(categories)
      .where(eq(categories.slug, "test-admin"))
      .limit(1);
    categoryId = cat?.id ?? crypto.randomUUID();
    if (!cat)
      await db
        .insert(categories)
        .values({ id: categoryId, slug: "test-admin", nameAr: "اختبار الإدارة", family: "aha" });
  }
});

afterAll(async () => {
  for (const id of created) await db.delete(products).where(eq(products.id, id));
  await db.delete(redirects).where(eq(redirects.toPath, "/ar/shop/never"));
  await cleanupFixtures();
  await db.delete(products).where(eq(products.categoryId, categoryId));
  await db.delete(categories).where(eq(categories.slug, "test-admin"));
  await cleanupAdminUsers();
  await pool.end();
});

describe("permissions (every action re-checks the role)", () => {
  it("refuses without a session, without 2FA, with an old session, and for customers", async () => {
    const input = {
      titleAr: "x",
      slug: "nope-1",
      type: "kit" as const,
      categoryId: crypto.randomUUID(),
    };
    expect(await createProductAction(input)).toEqual({ ok: false, error: "forbidden" });
    await signInAs("owner", { twoFactor: false });
    expect(await createProductAction(input)).toEqual({ ok: false, error: "forbidden" });
    await signInAs("owner", { sessionAgeMs: 13 * 60 * 60 * 1000 });
    expect(await createProductAction(input)).toEqual({ ok: false, error: "forbidden" });
    await signInAs("customer");
    expect(await createProductAction(input)).toEqual({ ok: false, error: "forbidden" });
  });

  it("editors manage products and categories", async () => {
    await signInAs("editor");
    const { id } = await newDraft();
    expect(id).toBeTruthy();
    const cat = await saveCategoryAction({
      slug: `cat-${id.slice(0, 6)}`,
      nameAr: "تصنيف",
      nameEn: "",
      family: "aha",
    });
    expect(cat.ok).toBe(true);
    if (cat.ok) await deleteCategoryAction({ id: cat.data.id });
  });
});

describe("products", () => {
  it("creates a draft and audits it with the actor", async () => {
    const actor = await signInAs("admin");
    const { id } = await newDraft();
    const row = await loaded(id);
    expect(row.status).toBe("draft");
    expect(row.regularPrice).toBe(0);
    const [entry] = await db
      .select()
      .from(auditLog)
      .where(and(eq(auditLog.entityId, id), eq(auditLog.action, "product.create")));
    expect(entry?.actorId).toBe(actor.id);
    expect(entry?.ip).toBe("203.0.113.7");
    expect(revalidated).toContain("catalog");
  });

  it("refuses a slug that is taken", async () => {
    await signInAs("owner");
    const { slug } = await newDraft();
    const again = await createProductAction({ titleAr: "x", slug, type: "kit", categoryId });
    expect(again).toMatchObject({ ok: false, error: "slugTaken" });
  });

  it("saves prices as halalas, validates sale < regular, and refuses a stale form", async () => {
    await signInAs("owner");
    const { id } = await newDraft();
    const row = await loaded(id);

    const bad = await updateProductAction(formOf(row, { salePrice: "250" }));
    expect(bad).toMatchObject({
      ok: false,
      error: "invalid",
      fieldErrors: { salePrice: ["saleBelowRegular"] },
    });

    const arabicDigits = await updateProductAction(formOf(row, { regularPrice: "١٩٩٫٥" }));
    expect(arabicDigits.ok).toBe(true);
    expect((await loaded(id)).regularPrice).toBe(19950);

    // The same (now stale) loadedAt again: someone else saved in between.
    const stale = await updateProductAction(formOf(row, { titleAr: "متأخر" }));
    expect(stale).toEqual({ ok: false, error: "conflict" });
  });

  it("rejects rich text with nodes the site cannot render", async () => {
    await signInAs("owner");
    const { id } = await newDraft();
    const evil = { type: "doc", content: [{ type: "iframe", attrs: { src: "https://x" } }] };
    const result = await updateProductAction(formOf(await loaded(id), { descriptionAr: evil }));
    expect(result).toMatchObject({ ok: false, fieldErrors: { descriptionAr: ["richText"] } });
  });

  it("a slug change leaves 301s from the old URL, without chains or loops", async () => {
    await signInAs("owner");
    const { id, slug } = await newDraft();
    await db
      .insert(redirects)
      .values({ fromPath: `/product/${slug}/`, toPath: `/ar/shop/${slug}` });

    const renamed = `${slug}-v2`;
    const first = await updateProductAction(formOf(await loaded(id), { slug: renamed }));
    expect(first.ok).toBe(true);
    const rows = await db
      .select()
      .from(redirects)
      .where(eq(redirects.toPath, `/ar/shop/${renamed}`));
    expect(rows.map((r) => r.fromPath).sort()).toEqual(
      [`/ar/shop/${slug}`, `/product/${slug}/`].sort(),
    );

    // Rename back: the redirect away from the restored URL is removed.
    const back = await updateProductAction(formOf(await loaded(id), { slug }));
    expect(back.ok).toBe(true);
    const fromOriginal = await db
      .select()
      .from(redirects)
      .where(eq(redirects.fromPath, `/ar/shop/${slug}`));
    expect(fromOriginal).toHaveLength(0);
    const legacy = await db
      .select()
      .from(redirects)
      .where(eq(redirects.fromPath, `/product/${slug}/`));
    expect(legacy[0]?.toPath).toBe(`/ar/shop/${slug}`);

    await db.delete(redirects).where(eq(redirects.fromPath, `/product/${slug}/`));
    for (const l of ["ar", "en"])
      await db.delete(redirects).where(eq(redirects.fromPath, `/${l}/shop/${renamed}`));
  });

  it("saves bag contents in the given order", async () => {
    await signInAs("editor");
    const { id } = await newDraft();
    const result = await saveContentsAction({
      productId: id,
      items: [
        { titleAr: "ب", titleEn: "", kind: "form", count: "", previewImage: null },
        { titleAr: "أ", titleEn: "B", kind: "slides", count: "40", previewImage: null },
      ],
    });
    expect(result.ok).toBe(true);
    const rows = await db
      .select()
      .from(productContents)
      .where(eq(productContents.productId, id))
      .orderBy(productContents.sort);
    expect(rows.map((r) => [r.titleAr, r.count, r.titleEn])).toEqual([
      ["ب", null, null],
      ["أ", 40, "B"],
    ]);

    const bad = await saveContentsAction({
      productId: id,
      items: [{ titleAr: "", titleEn: "", kind: "form", count: "x", previewImage: null }],
    });
    expect(bad).toMatchObject({
      ok: false,
      fieldErrors: { "items.0.titleAr": ["required"], "items.0.count": ["number"] },
    });
  });

  it("duplicates as a draft with a fresh slug and copies the bag", async () => {
    await signInAs("owner");
    const { id, slug } = await newDraft();
    await saveContentsAction({
      productId: id,
      items: [{ titleAr: "ملف", titleEn: "", kind: "guide", count: "", previewImage: null }],
    });
    await setProductStatusAction({ id, status: "published" });
    const copy = await duplicateProductAction({ id });
    expect(copy.ok).toBe(true);
    if (!copy.ok) return;
    created.push(copy.data.id);
    const row = await loaded(copy.data.id);
    expect(row.slug).toBe(`${slug}-copy`);
    expect(row.status).toBe("draft");
    const contents = await db
      .select()
      .from(productContents)
      .where(eq(productContents.productId, copy.data.id));
    expect(contents).toHaveLength(1);
  });

  it("deletes only drafts that were never ordered", async () => {
    await signInAs("owner");
    const { id } = await newDraft();
    await setProductStatusAction({ id, status: "published" });
    expect(await deleteProductAction({ id })).toEqual({ ok: false, error: "inUse" });

    const sold = await makeProduct("kit", 1000);
    await db.update(products).set({ status: "draft" }).where(eq(products.id, sold.productId));
    const orderId = crypto.randomUUID();
    await db.insert(orders).values({
      id: orderId,
      number: `HQ-T${orderId.slice(0, 6)}`,
      email: "x@example.test",
      name: "x",
      locale: "ar",
      subtotal: 1000,
      discount: 0,
      total: 1000,
    });
    await db
      .insert(orderItems)
      .values({ orderId, productId: sold.productId, titleSnapshotAr: "x", priceSnapshot: 1000 });
    expect(await deleteProductAction({ id: sold.productId })).toEqual({
      ok: false,
      error: "inUse",
    });
    await db.delete(orders).where(eq(orders.id, orderId));

    const { id: draft } = await newDraft();
    expect(await deleteProductAction({ id: draft })).toEqual({ ok: true, data: undefined });
    expect(await db.select().from(products).where(eq(products.id, draft))).toHaveLength(0);
  });
});
