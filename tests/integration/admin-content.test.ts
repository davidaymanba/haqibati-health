import { eq, inArray } from "drizzle-orm";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("next/headers", async () => (await import("../helpers/admin")).mockModules().headers);
vi.mock("next/cache", async () => (await import("../helpers/admin")).mockModules().cache);
vi.mock("next/server", async (importOriginal) =>
  (await import("../helpers/admin")).serverMock(importOriginal),
);
vi.mock("@/lib/auth/auth", async () => (await import("../helpers/admin")).mockModules().auth);

import { db, pool } from "@/db";
import { contentBlocks, faqs, quizQuestions, siteSettings, testimonials } from "@/db/schema";
import {
  saveHeroAction,
  saveQuizQuestionAction,
  saveRichBlockAction,
  saveSiteFaqsAction,
  saveStatsAction,
  saveTestimonialAction,
  setQuizStatusAction,
} from "@/lib/actions/admin/content";

import { cleanupAdminUsers, revalidated, signInAs, signOut } from "../helpers/admin";

/**
 * Content admin. Shared rows (a legal page, the hero, stats, one FAQ page) are snapshotted
 * before and restored after, so the suite leaves the test database as it found it.
 */

const doc = (text: string) => ({
  type: "doc",
  content: [{ type: "paragraph", content: [{ type: "text", text }] }],
});

let savedBlocks: (typeof contentBlocks.$inferSelect)[] = [];
let savedStats: (typeof siteSettings.$inferSelect)[] = [];
let savedFaqs: (typeof faqs.$inferSelect)[] = [];
const testimonialIds: string[] = [];
const quizIds: string[] = [];

beforeAll(async () => {
  savedBlocks = await db
    .select()
    .from(contentBlocks)
    .where(inArray(contentBlocks.key, ["legal.refund", "home.hero"]));
  savedStats = await db.select().from(siteSettings).where(eq(siteSettings.key, "stats"));
  savedFaqs = await db.select().from(faqs).where(eq(faqs.page, "trainers"));
});

beforeEach(() => {
  signOut();
  revalidated.length = 0;
});

afterAll(async () => {
  await db.delete(contentBlocks).where(inArray(contentBlocks.key, ["legal.refund", "home.hero"]));
  if (savedBlocks.length) await db.insert(contentBlocks).values(savedBlocks);
  await db.delete(siteSettings).where(eq(siteSettings.key, "stats"));
  if (savedStats.length) await db.insert(siteSettings).values(savedStats);
  await db.delete(faqs).where(eq(faqs.page, "trainers"));
  if (savedFaqs.length) await db.insert(faqs).values(savedFaqs);
  if (testimonialIds.length)
    await db.delete(testimonials).where(inArray(testimonials.id, testimonialIds));
  if (quizIds.length) await db.delete(quizQuestions).where(inArray(quizQuestions.id, quizIds));
  await cleanupAdminUsers();
  await pool.end();
});

describe("content permissions", () => {
  it("editors manage content; customers cannot", async () => {
    await signInAs("customer");
    expect(
      await saveRichBlockAction({ key: "legal.refund", valueAr: doc("x"), valueEn: null }),
    ).toEqual({ ok: false, error: "forbidden" });
    await signInAs("editor");
    expect(
      await saveRichBlockAction({
        key: "legal.refund",
        valueAr: doc("سياسة الاسترجاع"),
        valueEn: doc("Refund policy"),
      }),
    ).toEqual({ ok: true, data: undefined });
    expect(revalidated).toContain("content");
    const [row] = await db
      .select()
      .from(contentBlocks)
      .where(eq(contentBlocks.key, "legal.refund"));
    expect(JSON.stringify(row?.valueAr)).toContain("سياسة الاسترجاع");
  });
});

describe("pages", () => {
  it("rejects unknown blocks and unsupported rich text", async () => {
    await signInAs("editor");
    expect(
      await saveRichBlockAction({
        key: "home.secret" as "legal.refund",
        valueAr: doc("x"),
        valueEn: null,
      }),
    ).toMatchObject({ ok: false, error: "invalid" });
    expect(
      await saveRichBlockAction({
        key: "legal.refund",
        valueAr: { type: "doc", content: [{ type: "image", attrs: { src: "https://x" } }] },
        valueEn: null,
      }),
    ).toMatchObject({ ok: false, fieldErrors: { valueAr: ["richText"] } });
  });

  it("stores the hero override per language, and clears it when empty", async () => {
    await signInAs("editor");
    const blank = { eyebrow: "", title: "", body: "" };
    expect(await saveHeroAction({ ar: { ...blank, title: "عنوان جديد" }, en: blank })).toEqual({
      ok: true,
      data: undefined,
    });
    let [row] = await db.select().from(contentBlocks).where(eq(contentBlocks.key, "home.hero"));
    expect(row?.valueAr).toEqual({ eyebrow: null, title: "عنوان جديد", body: null });
    expect(row?.valueEn).toBeNull();
    await saveHeroAction({ ar: blank, en: blank });
    [row] = await db.select().from(contentBlocks).where(eq(contentBlocks.key, "home.hero"));
    expect(row?.valueAr).toBeNull();
  });
});

describe("stats", () => {
  it("accepts Arabic digits and removes the setting when emptied", async () => {
    await signInAs("editor");
    expect(
      await saveStatsAction({
        items: [{ monitorLabel: "HR", labelAr: "متدرب", labelEn: "", value: "١٢٠٠", suffix: "+" }],
      }),
    ).toEqual({ ok: true, data: undefined });
    const [row] = await db.select().from(siteSettings).where(eq(siteSettings.key, "stats"));
    expect(row?.value).toEqual([
      {
        key: "stat-1",
        monitorLabel: "HR",
        labelAr: "متدرب",
        labelEn: null,
        value: 1200,
        suffix: "+",
      },
    ]);
    expect(revalidated).toContain("settings");
    await saveStatsAction({ items: [] });
    expect(await db.select().from(siteSettings).where(eq(siteSettings.key, "stats"))).toHaveLength(
      0,
    );
  });
});

describe("testimonials", () => {
  const base = {
    name: "سارة",
    roleAr: "ممرضة",
    roleEn: "",
    quoteAr: "حقيبة مرتبة وواضحة.",
    quoteEn: "",
    photo: "",
  };

  it("cannot be published without consent", async () => {
    await signInAs("editor");
    expect(
      await saveTestimonialAction({ ...base, consent: false, isPublished: true }),
    ).toMatchObject({ ok: false, error: "invalid", fieldErrors: { consent: ["consent"] } });
  });

  it("records when consent was confirmed and keeps that date on edits", async () => {
    await signInAs("editor");
    const created = await saveTestimonialAction({ ...base, consent: true, isPublished: true });
    if (!created.ok) throw new Error(created.error);
    testimonialIds.push(created.data.id);
    const [first] = await db
      .select()
      .from(testimonials)
      .where(eq(testimonials.id, created.data.id));
    expect(first?.consentConfirmedAt).toBeInstanceOf(Date);
    expect(revalidated).toContain("testimonials");

    await saveTestimonialAction({
      ...base,
      id: created.data.id,
      quoteAr: "نص معدّل",
      consent: true,
      isPublished: true,
    });
    const [edited] = await db
      .select()
      .from(testimonials)
      .where(eq(testimonials.id, created.data.id));
    expect(edited?.consentConfirmedAt?.getTime()).toBe(first?.consentConfirmedAt?.getTime());

    await saveTestimonialAction({
      ...base,
      id: created.data.id,
      consent: false,
      isPublished: false,
    });
    const [revoked] = await db
      .select()
      .from(testimonials)
      .where(eq(testimonials.id, created.data.id));
    expect(revoked?.consentConfirmedAt).toBeNull();
  });
});

describe("site FAQs", () => {
  it("replaces one page's list in order", async () => {
    await signInAs("editor");
    const items = [
      { qAr: "س١", qEn: "", aAr: "ج١", aEn: "", isPublished: true },
      { qAr: "س٢", qEn: "Q2", aAr: "ج٢", aEn: "A2", isPublished: false },
    ];
    expect(await saveSiteFaqsAction({ page: "trainers", items })).toEqual({
      ok: true,
      data: undefined,
    });
    const rows = await db.select().from(faqs).where(eq(faqs.page, "trainers"));
    expect(rows.sort((a, b) => a.sort - b.sort).map((r) => [r.qAr, r.qEn, r.isPublished])).toEqual([
      ["س١", null, true],
      ["س٢", "Q2", false],
    ]);
    expect(
      await saveSiteFaqsAction({ page: "trainers", items: [{ ...items[0]!, aAr: "" }] }),
    ).toMatchObject({ ok: false, fieldErrors: { "items.0.aAr": ["required"] } });
  });
});

describe("BLS quiz", () => {
  const question = {
    promptAr: "كم ضغطة في الدقيقة؟",
    promptEn: "",
    options: [
      { ar: "٦٠–٨٠", en: "" },
      { ar: "١٠٠–١٢٠", en: "" },
    ],
    correctIndex: 1,
    explanationAr: "",
    explanationEn: "",
    source: "اختبار",
  };

  it("validates the correct answer", async () => {
    await signInAs("editor");
    expect(await saveQuizQuestionAction({ ...question, correctIndex: 2 })).toMatchObject({
      ok: false,
      fieldErrors: { correctIndex: ["correct"] },
    });
  });

  it("starts as a draft, publishes, and goes back to review when edited", async () => {
    await signInAs("editor");
    const created = await saveQuizQuestionAction(question);
    if (!created.ok) throw new Error(created.error);
    quizIds.push(created.data.id);
    const status = async () =>
      (await db.select().from(quizQuestions).where(eq(quizQuestions.id, created.data.id)))[0]
        ?.status;
    expect(await status()).toBe("draft");
    expect(await setQuizStatusAction({ id: created.data.id, status: "published" })).toEqual({
      ok: true,
      data: undefined,
    });
    expect(await status()).toBe("published");
    expect(revalidated).toContain("quiz");
    await saveQuizQuestionAction({ ...question, id: created.data.id, source: "AHA 2020" });
    expect(await status()).toBe("draft");
  });
});
