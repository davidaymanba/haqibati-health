import "server-only";

import { asc, eq, inArray } from "drizzle-orm";

import { db } from "@/db";
import { contentBlocks, faqs, quizQuestions, siteSettings, testimonials, user } from "@/db/schema";
import { parseSettings } from "@/lib/settings/schema";
import { RICH_BLOCKS } from "@/lib/validation/admin/content";

import { HERO_KEY } from "../content";

/** Uncached reads for the admin editors (the site reads through lib/data/content.ts). */
export async function contentBlocksForEdit() {
  const rows = await db
    .select({
      key: contentBlocks.key,
      valueAr: contentBlocks.valueAr,
      valueEn: contentBlocks.valueEn,
      updatedAt: contentBlocks.updatedAt,
      updatedBy: user.name,
    })
    .from(contentBlocks)
    .leftJoin(user, eq(user.id, contentBlocks.updatedBy))
    .where(inArray(contentBlocks.key, [...RICH_BLOCKS, HERO_KEY]));
  return new Map(rows.map((r) => [r.key, r]));
}

export async function statsForEdit() {
  const rows = await db
    .select({ key: siteSettings.key, value: siteSettings.value })
    .from(siteSettings)
    .where(eq(siteSettings.key, "stats"));
  return parseSettings(rows).settings.stats ?? [];
}

export async function testimonialsForEdit() {
  return db.select().from(testimonials).orderBy(asc(testimonials.sort));
}

export async function faqsForEdit() {
  return db.select().from(faqs).orderBy(asc(faqs.page), asc(faqs.sort));
}

export async function quizForEdit() {
  return db
    .select()
    .from(quizQuestions)
    .where(eq(quizQuestions.quiz, "bls"))
    .orderBy(asc(quizQuestions.sort));
}
