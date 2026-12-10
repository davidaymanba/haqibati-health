import "server-only";

import { and, asc, eq } from "drizzle-orm";
import { cacheLife, cacheTag } from "next/cache";

import { db } from "@/db";
import { contentBlocks, faqs, siteSettings, testimonials } from "@/db/schema";
import { parseSettings, type Settings } from "@/lib/settings/schema";

import { TAGS } from "./tags";

export async function getSettings(): Promise<Settings> {
  "use cache";
  cacheLife("hours");
  cacheTag(TAGS.settings);
  const rows = await db
    .select({ key: siteSettings.key, value: siteSettings.value })
    .from(siteSettings);
  const { settings, invalid } = parseSettings(rows);
  if (invalid.length > 0)
    console.warn(`[settings] ignoring invalid values for: ${invalid.join(", ")}`);
  return settings;
}

/** An editable block (e.g. "legal.terms"). Values are bilingual JSON; null when unset. */
export async function getContentBlock(key: string) {
  "use cache";
  cacheLife("hours");
  cacheTag(TAGS.content);
  const [row] = await db.select().from(contentBlocks).where(eq(contentBlocks.key, key)).limit(1);
  return row ?? null;
}

/** Published testimonials only (real, with consent: §10). */
export async function getTestimonials() {
  "use cache";
  cacheLife("hours");
  cacheTag(TAGS.testimonials);
  return db
    .select()
    .from(testimonials)
    .where(eq(testimonials.isPublished, true))
    .orderBy(asc(testimonials.sort));
}

export async function getFaqs(page: string) {
  "use cache";
  cacheLife("hours");
  cacheTag(TAGS.faqs);
  return db
    .select()
    .from(faqs)
    .where(and(eq(faqs.page, page), eq(faqs.isPublished, true)))
    .orderBy(asc(faqs.sort));
}
