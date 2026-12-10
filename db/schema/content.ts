import {
  boolean,
  index,
  int,
  json,
  mysqlEnum,
  mysqlTable,
  smallint,
  text,
  tinyint,
  varchar,
} from "drizzle-orm/mysql-core";

import { createdAt, id, ref, updatedAt, userRef, utc } from "./_helpers";
import { user } from "./auth";
import { products } from "./catalog";

/** Only real testimonials, published with the person's consent (§6, §10). */
export const testimonials = mysqlTable("testimonials", {
  id: id(),
  name: varchar({ length: 255 }).notNull(),
  roleAr: varchar({ length: 255 }),
  roleEn: varchar({ length: 255 }),
  quoteAr: text().notNull(),
  quoteEn: text(),
  rating: tinyint({ unsigned: true }),
  photo: varchar({ length: 512 }),
  consentConfirmedAt: utc(),
  isPublished: boolean().notNull().default(false),
  sort: smallint().notNull().default(0),
  createdAt: createdAt(),
  updatedAt: updatedAt(),
});

/** Site-wide FAQ (home page, consultation page). Product FAQs live in product_faqs. */
export const faqs = mysqlTable("faqs", {
  id: id(),
  page: varchar({ length: 64 }).notNull().default("home"),
  qAr: varchar({ length: 500 }).notNull(),
  qEn: varchar({ length: 500 }),
  aAr: text().notNull(),
  aEn: text(),
  isPublished: boolean().notNull().default(true),
  sort: smallint().notNull().default(0),
});

/** Editable section copy and legal pages, keyed (e.g. "home.hero", "legal.terms"). */
export const contentBlocks = mysqlTable("content_blocks", {
  key: varchar({ length: 128 }).primaryKey(),
  valueAr: json().$type<unknown>(),
  valueEn: json().$type<unknown>(),
  updatedBy: userRef().references(() => user.id, { onDelete: "set null" }),
  updatedAt: updatedAt(),
});

/** Contact info, social links, WhatsApp number, announcement bar, stats numbers … */
export const siteSettings = mysqlTable("site_settings", {
  key: varchar({ length: 128 }).primaryKey(),
  value: json().$type<unknown>().notNull(),
  updatedBy: userRef().references(() => user.id, { onDelete: "set null" }),
  updatedAt: updatedAt(),
});

export const leads = mysqlTable(
  "leads",
  {
    id: id(),
    email: varchar({ length: 255 }).notNull(),
    name: varchar({ length: 255 }),
    source: varchar({ length: 64 }).notNull(), // e.g. "quiz:bls", "free:jadah-ten", "contact"
    locale: varchar({ length: 2 }).notNull().default("ar"),
    productId: ref().references(() => products.id, { onDelete: "set null" }),
    marketingConsent: boolean().notNull().default(false),
    /** Contact-form message (source "contact"); null for plain email captures. */
    message: text(),
    phone: varchar({ length: 32 }),
    createdAt: createdAt(),
  },
  (t) => [index("leads_email_idx").on(t.email), index("leads_created_idx").on(t.createdAt)],
);

export const auditLog = mysqlTable(
  "audit_log",
  {
    id: id(),
    actorId: userRef().references(() => user.id, { onDelete: "set null" }),
    action: varchar({ length: 64 }).notNull(), // e.g. "product.update", "order.mark_paid"
    entity: varchar({ length: 64 }).notNull(),
    entityId: varchar({ length: 64 }),
    diff: json().$type<unknown>(),
    reason: varchar({ length: 1000 }),
    ip: varchar({ length: 64 }),
    createdAt: createdAt(),
  },
  (t) => [
    index("audit_log_entity_idx").on(t.entity, t.entityId),
    index("audit_log_created_idx").on(t.createdAt),
  ],
);

/** 301s from old WordPress URLs (§9). Paths are stored decoded, without the domain. */
export const redirects = mysqlTable("redirects", {
  id: id(),
  fromPath: varchar({ length: 700 }).notNull().unique(),
  toPath: varchar({ length: 700 }).notNull(),
  code: smallint({ unsigned: true }).notNull().default(301),
  hits: int({ unsigned: true }).notNull().default(0),
  createdAt: createdAt(),
  updatedAt: updatedAt(),
});

export const QUIZ_STATUSES = ["draft", "published"] as const;

export type QuizOption = { ar: string; en: string | null };

/**
 * Free quiz questions (/quiz/bls). Drafts are visible outside production only, flagged
 * "awaiting review"; the owner publishes them after checking (§10: owner-written material).
 */
export const quizQuestions = mysqlTable(
  "quiz_questions",
  {
    id: id(),
    quiz: varchar({ length: 32 }).notNull().default("bls"),
    promptAr: text().notNull(),
    promptEn: text(),
    options: json().$type<QuizOption[]>().notNull(),
    correctIndex: tinyint({ unsigned: true }).notNull(),
    explanationAr: text(),
    explanationEn: text(),
    /** Where the fact comes from, for the owner's review (not shown to visitors). */
    source: varchar({ length: 500 }),
    status: mysqlEnum(QUIZ_STATUSES).notNull().default("draft"),
    sort: smallint().notNull().default(0),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [index("quiz_questions_quiz_idx").on(t.quiz, t.status, t.sort)],
);
