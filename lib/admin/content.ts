import "server-only";

import { desc, eq } from "drizzle-orm";
import { updateTag } from "next/cache";
import type { z } from "zod";

import { db } from "@/db";
import { contentBlocks, faqs, quizQuestions, siteSettings, testimonials } from "@/db/schema";
import { TAGS } from "@/lib/data/tags";
import type {
  heroSchema,
  orderSchema,
  quizQuestionSchema,
  quizStatusSchema,
  richBlockSchema,
  siteFaqsSchema,
  statsSchema,
  testimonialSchema,
} from "@/lib/validation/admin/content";

import { type AdminContext, AdminError } from "./action";
import { audit, diffOf } from "./audit";

/**
 * Site content (§8 Content). Every save is audited and refreshes the matching cache tag, so the
 * public pages show the change on their next request.
 */

export const HERO_KEY = "home.hero";

async function upsertBlock(
  key: string,
  valueAr: unknown,
  valueEn: unknown,
  ctx: AdminContext,
  action: string,
) {
  await db.transaction(async (tx) => {
    const [before] = await tx.select().from(contentBlocks).where(eq(contentBlocks.key, key));
    await tx
      .insert(contentBlocks)
      .values({ key, valueAr, valueEn, updatedBy: ctx.userId })
      .onDuplicateKeyUpdate({ set: { valueAr, valueEn, updatedBy: ctx.userId } });
    await audit(tx, ctx, {
      action,
      entity: "content",
      entityId: key,
      // Rich documents are large: record which language changed, not the documents.
      diff: {
        ar: [
          before ? "set" : null,
          JSON.stringify(before?.valueAr) === JSON.stringify(valueAr) ? "same" : "changed",
        ],
        en: [
          before ? "set" : null,
          JSON.stringify(before?.valueEn) === JSON.stringify(valueEn) ? "same" : "changed",
        ],
      },
    });
  });
  updateTag(TAGS.content);
}

export async function saveRichBlock(input: z.output<typeof richBlockSchema>, ctx: AdminContext) {
  await upsertBlock(input.key, input.valueAr, input.valueEn, ctx, "content.block");
}

export async function saveHero(input: z.output<typeof heroSchema>, ctx: AdminContext) {
  const empty = (v: typeof input.ar) => !v.eyebrow && !v.title && !v.body;
  await upsertBlock(
    HERO_KEY,
    empty(input.ar) ? null : input.ar,
    empty(input.en) ? null : input.en,
    ctx,
    "content.hero",
  );
}

export async function saveStats(input: z.output<typeof statsSchema>, ctx: AdminContext) {
  const value = input.items.map((s, i) => ({ key: `stat-${i + 1}`, ...s }));
  await db.transaction(async (tx) => {
    const [before] = await tx.select().from(siteSettings).where(eq(siteSettings.key, "stats"));
    if (value.length === 0) {
      await tx.delete(siteSettings).where(eq(siteSettings.key, "stats"));
    } else {
      await tx
        .insert(siteSettings)
        .values({ key: "stats", value, updatedBy: ctx.userId })
        .onDuplicateKeyUpdate({ set: { value, updatedBy: ctx.userId } });
    }
    await audit(tx, ctx, {
      action: "content.stats",
      entity: "settings",
      entityId: "stats",
      diff: { stats: [before?.value ?? null, value.length ? value : null] },
    });
  });
  updateTag(TAGS.settings);
}

// ── Testimonials ────────────────────────────────────────────────────────────

export async function saveTestimonial(
  input: z.output<typeof testimonialSchema>,
  ctx: AdminContext,
) {
  const id = await db.transaction(async (tx) => {
    const before = input.id
      ? (await tx.select().from(testimonials).where(eq(testimonials.id, input.id)).for("update"))[0]
      : undefined;
    if (input.id && !before) throw new AdminError("notFound");
    const values = {
      name: input.name,
      roleAr: input.roleAr,
      roleEn: input.roleEn,
      quoteAr: input.quoteAr,
      quoteEn: input.quoteEn,
      photo: input.photo,
      // Keep the original confirmation time; clear it when the box is unticked.
      consentConfirmedAt: input.consent ? (before?.consentConfirmedAt ?? new Date()) : null,
      isPublished: input.isPublished,
    };
    const id = input.id ?? crypto.randomUUID();
    if (before) {
      await tx.update(testimonials).set(values).where(eq(testimonials.id, id));
    } else {
      const [last] = await tx
        .select({ sort: testimonials.sort })
        .from(testimonials)
        .orderBy(testimonials.sort)
        .limit(1);
      await tx.insert(testimonials).values({ id, ...values, sort: (last?.sort ?? 0) - 1 });
    }
    const diffable = {
      name: values.name,
      roleAr: values.roleAr,
      roleEn: values.roleEn,
      quoteAr: values.quoteAr,
      quoteEn: values.quoteEn,
      photo: values.photo,
      isPublished: values.isPublished,
    };
    await audit(tx, ctx, {
      action: before ? "testimonial.update" : "testimonial.create",
      entity: "testimonial",
      entityId: id,
      diff: {
        ...diffOf(before ?? null, diffable),
        consent: [Boolean(before?.consentConfirmedAt), input.consent],
      },
    });
    return id;
  });
  updateTag(TAGS.testimonials);
  return { id };
}

export async function deleteTestimonial(id: string, ctx: AdminContext) {
  await db.transaction(async (tx) => {
    const [row] = await tx.select().from(testimonials).where(eq(testimonials.id, id));
    if (!row) throw new AdminError("notFound");
    await tx.delete(testimonials).where(eq(testimonials.id, id));
    await audit(tx, ctx, {
      action: "testimonial.delete",
      entity: "testimonial",
      entityId: id,
      diff: { name: [row.name, null] },
    });
  });
  updateTag(TAGS.testimonials);
}

/** Saves a new order (`ids` first to last). Ids that are not in the table are ignored. */
async function reorder(
  table: typeof testimonials | typeof quizQuestions,
  ids: string[],
  ctx: AdminContext,
  entity: string,
) {
  await db.transaction(async (tx) => {
    for (const [i, id] of ids.entries()) {
      await tx.update(table).set({ sort: i }).where(eq(table.id, id));
    }
    await audit(tx, ctx, {
      action: `${entity}.reorder`,
      entity,
      diff: { count: [null, ids.length] },
    });
  });
}

export async function reorderTestimonials(input: z.output<typeof orderSchema>, ctx: AdminContext) {
  await reorder(testimonials, input.ids, ctx, "testimonial");
  updateTag(TAGS.testimonials);
}

// ── Site FAQs ───────────────────────────────────────────────────────────────

/** Replaces one page's FAQ list (order = list order). */
export async function saveSiteFaqs(input: z.output<typeof siteFaqsSchema>, ctx: AdminContext) {
  await db.transaction(async (tx) => {
    const before = await tx.select({ id: faqs.id }).from(faqs).where(eq(faqs.page, input.page));
    await tx.delete(faqs).where(eq(faqs.page, input.page));
    if (input.items.length > 0) {
      await tx
        .insert(faqs)
        .values(input.items.map((f, sort) => ({ ...f, page: input.page, sort })));
    }
    await audit(tx, ctx, {
      action: "faq.save",
      entity: "faq",
      entityId: input.page,
      diff: { count: [before.length, input.items.length] },
    });
  });
  updateTag(TAGS.faqs);
}

// ── BLS quiz ────────────────────────────────────────────────────────────────

export async function saveQuizQuestion(
  input: z.output<typeof quizQuestionSchema>,
  ctx: AdminContext,
) {
  const id = await db.transaction(async (tx) => {
    const values = {
      promptAr: input.promptAr,
      promptEn: input.promptEn,
      options: input.options,
      correctIndex: input.correctIndex,
      explanationAr: input.explanationAr,
      explanationEn: input.explanationEn,
      source: input.source,
    };
    if (input.id) {
      const [before] = await tx
        .select()
        .from(quizQuestions)
        .where(eq(quizQuestions.id, input.id))
        .for("update");
      if (!before) throw new AdminError("notFound");
      // Editing a published question sends it back to review: the owner re-approves it.
      await tx
        .update(quizQuestions)
        .set({ ...values, status: "draft" })
        .where(eq(quizQuestions.id, input.id));
      await audit(tx, ctx, {
        action: "quiz.update",
        entity: "quiz_question",
        entityId: input.id,
        diff: diffOf(before, { ...values, status: "draft" }),
      });
      return input.id;
    }
    const id = crypto.randomUUID();
    const [last] = await tx
      .select({ sort: quizQuestions.sort })
      .from(quizQuestions)
      .where(eq(quizQuestions.quiz, "bls"))
      .orderBy(desc(quizQuestions.sort))
      .limit(1);
    await tx
      .insert(quizQuestions)
      .values({ id, quiz: "bls", ...values, status: "draft", sort: (last?.sort ?? 0) + 1 });
    await audit(tx, ctx, { action: "quiz.create", entity: "quiz_question", entityId: id });
    return id;
  });
  updateTag(TAGS.quiz);
  return { id };
}

export async function setQuizStatus(input: z.output<typeof quizStatusSchema>, ctx: AdminContext) {
  await db.transaction(async (tx) => {
    const [row] = await tx
      .select({ status: quizQuestions.status })
      .from(quizQuestions)
      .where(eq(quizQuestions.id, input.id));
    if (!row) throw new AdminError("notFound");
    if (row.status === input.status) throw new AdminError("alreadyDone");
    await tx
      .update(quizQuestions)
      .set({ status: input.status })
      .where(eq(quizQuestions.id, input.id));
    await audit(tx, ctx, {
      action: input.status === "published" ? "quiz.publish" : "quiz.unpublish",
      entity: "quiz_question",
      entityId: input.id,
    });
  });
  updateTag(TAGS.quiz);
}

export async function deleteQuizQuestion(id: string, ctx: AdminContext) {
  await db.transaction(async (tx) => {
    const [row] = await tx.select().from(quizQuestions).where(eq(quizQuestions.id, id));
    if (!row) throw new AdminError("notFound");
    await tx.delete(quizQuestions).where(eq(quizQuestions.id, id));
    await audit(tx, ctx, {
      action: "quiz.delete",
      entity: "quiz_question",
      entityId: id,
      diff: { promptAr: [row.promptAr, null] },
    });
  });
  updateTag(TAGS.quiz);
}

export async function reorderQuiz(input: z.output<typeof orderSchema>, ctx: AdminContext) {
  await reorder(quizQuestions, input.ids, ctx, "quiz_question");
  updateTag(TAGS.quiz);
}
