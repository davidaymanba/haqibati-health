import { z } from "zod";

import { idField, imageUrlField, optText, reqText, tiptapField, toWesternDigits } from "./common";
import { faqItemSchema } from "./product";

/**
 * Site content (§8 Content). Rich pages are Tiptap JSON; the home hero is short plain text that
 * overrides the default copy in messages/*.json when set. Testimonials must have the person's
 * consent before they can be published (§10).
 */

/** Rich-text pages the owner edits (content_blocks keys). */
export const RICH_BLOCKS = ["legal.terms", "legal.privacy", "legal.refund"] as const;
export type RichBlockKey = (typeof RICH_BLOCKS)[number];

export const richBlockSchema = z.object({
  key: z.enum(RICH_BLOCKS),
  valueAr: tiptapField,
  valueEn: tiptapField,
});

const heroText = z.object({
  eyebrow: optText(80),
  title: optText(160),
  body: optText(500),
});
export type HeroText = z.output<typeof heroText>;

export const heroSchema = z.object({ ar: heroText, en: heroText });

// ── Stats (site_settings "stats") ───────────────────────────────────────────

export const statItemSchema = z.object({
  monitorLabel: reqText(8),
  labelAr: reqText(60),
  labelEn: optText(60),
  value: z
    .string()
    .trim()
    .transform(toWesternDigits)
    .refine((v) => /^\d{1,9}$/.test(v), "number")
    .transform(Number),
  suffix: z
    .string()
    .trim()
    .max(4, "tooLong")
    .transform((v) => v || undefined),
});
export const statsSchema = z.object({ items: z.array(statItemSchema).max(6, "tooMany") });

// ── Testimonials ────────────────────────────────────────────────────────────

export const testimonialSchema = z
  .object({
    id: idField.optional(),
    name: reqText(255),
    roleAr: optText(255),
    roleEn: optText(255),
    quoteAr: reqText(2000),
    quoteEn: optText(2000),
    photo: imageUrlField,
    /** The owner confirms the person agreed to be quoted (§10). */
    consent: z.boolean(),
    isPublished: z.boolean(),
  })
  .refine((t) => !t.isPublished || t.consent, { message: "consent", path: ["consent"] });
export type TestimonialInput = z.input<typeof testimonialSchema>;

export const orderSchema = z.object({ ids: z.array(idField).max(500) });

// ── Site FAQs ───────────────────────────────────────────────────────────────

/** Pages with their own FAQ list (home, consultation and the family landing pages). */
export const FAQ_PAGES = [
  "home",
  "consultation",
  "questions",
  "heartcode",
  "trainers",
  "jadah",
] as const;

export const siteFaqsSchema = z.object({
  page: z.enum(FAQ_PAGES),
  items: z.array(faqItemSchema.extend({ isPublished: z.boolean() })).max(100),
});

// ── BLS quiz ────────────────────────────────────────────────────────────────

export const quizQuestionSchema = z
  .object({
    id: idField.optional(),
    promptAr: reqText(2000),
    promptEn: optText(2000),
    options: z
      .array(z.object({ ar: reqText(500), en: optText(500) }))
      .min(2, "options")
      .max(6, "options"),
    correctIndex: z.coerce.number().int().min(0),
    explanationAr: optText(3000),
    explanationEn: optText(3000),
    source: optText(500),
  })
  .refine((q) => q.correctIndex < q.options.length, {
    message: "correct",
    path: ["correctIndex"],
  });
export type QuizQuestionInput = z.input<typeof quizQuestionSchema>;

export const quizStatusSchema = z.object({
  id: idField,
  status: z.enum(["draft", "published"]),
});
