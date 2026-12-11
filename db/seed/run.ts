import { sql } from "drizzle-orm";
import type { MySql2Database } from "drizzle-orm/mysql2";

import { sarToHalalas } from "@/lib/money";

import type * as schemaModule from "../schema";
import {
  availabilityRules,
  categories,
  products,
  quizQuestions,
  redirects,
  siteSettings,
} from "../schema";
import {
  AVAILABILITY_SEED,
  CATEGORY_SEED,
  PRODUCT_SEED,
  REDIRECT_SEED,
  SETTINGS_SEED,
} from "./data";
import { QUIZ_SEED } from "./quiz";

type Database = MySql2Database<typeof schemaModule>;

/** Idempotent: safe to run repeatedly (upserts on unique slugs / paths). */
export async function seed(db: Database) {
  await db.transaction(async (tx) => {
    for (const [index, c] of CATEGORY_SEED.entries()) {
      await tx
        .insert(categories)
        .values({ ...c, sort: index })
        .onDuplicateKeyUpdate({
          set: { nameAr: c.nameAr, nameEn: c.nameEn, family: c.family, sort: index },
        });
    }

    const categoryIds = new Map(
      (await tx.select({ id: categories.id, slug: categories.slug }).from(categories)).map((c) => [
        c.slug,
        c.id,
      ]),
    );

    for (const [index, p] of PRODUCT_SEED.entries()) {
      const categoryId = categoryIds.get(p.category);
      if (!categoryId) throw new Error(`Unknown category ${p.category} for ${p.slug}`);
      const regularPrice = sarToHalalas(p.priceSar);
      // Only catalogue facts are refreshed on re-run; edits made in admin to copy are preserved.
      await tx
        .insert(products)
        .values({
          slug: p.slug,
          type: p.type,
          level: p.level,
          categoryId,
          titleAr: p.titleAr,
          titleEn: p.titleEn,
          regularPrice,
          salePrice: null,
          status: "published",
          sort: index,
        })
        .onDuplicateKeyUpdate({
          set: { type: p.type, level: p.level, categoryId, regularPrice, sort: index },
        });
    }

    for (const r of REDIRECT_SEED) {
      await tx
        .insert(redirects)
        .values({ ...r, code: 301 })
        .onDuplicateKeyUpdate({ set: { toPath: r.toPath } });
    }

    for (const setting of SETTINGS_SEED) {
      // Insert-only: a value already edited in admin wins.
      await tx
        .insert(siteSettings)
        .values(setting)
        .onDuplicateKeyUpdate({ set: { key: sql`${siteSettings.key}` } });
    }

    // Only into an empty table: once the owner sets real hours in admin, the seed never touches them.
    const [anyRule] = await tx
      .select({ id: availabilityRules.id })
      .from(availabilityRules)
      .limit(1);
    if (!anyRule) await tx.insert(availabilityRules).values(AVAILABILITY_SEED);

    for (const q of QUIZ_SEED) {
      // Insert-only (fixed ids): reviewed or edited questions are never overwritten.
      await tx
        .insert(quizQuestions)
        .values(q)
        .onDuplicateKeyUpdate({ set: { id: sql`${quizQuestions.id}` } });
    }
  });

  const [counts] = (await db.execute(sql`
    SELECT
      (SELECT COUNT(*) FROM categories) AS categories,
      (SELECT COUNT(*) FROM products) AS products,
      (SELECT COUNT(*) FROM redirects) AS redirects
  `)) as unknown as [{ categories: number; products: number; redirects: number }[]];
  return counts[0];
}
