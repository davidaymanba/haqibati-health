import { relations } from "drizzle-orm";
import {
  bigint,
  boolean,
  index,
  int,
  json,
  mysqlEnum,
  mysqlTable,
  smallint,
  text,
  varchar,
} from "drizzle-orm/mysql-core";

import { createdAt, id, money, ref, updatedAt } from "./_helpers";

/**
 * Bilingual pattern (decided in Phase 1): one column per locale.
 * `*_ar` is the source language and NOT NULL where required; `*_en` is nullable.
 * An empty `*_en` falls back to Arabic and shows as "missing translation" in admin (see lib/i18n/pick.ts).
 */

/** Tiptap document stored as JSON (rendered server-side). */
export type TiptapDoc = { type: "doc"; content?: unknown[] };

export const CATEGORY_FAMILIES = [
  "aha",
  "sha",
  "questions",
  "video",
  "consultation",
  "jadah",
] as const;
export const PRODUCT_TYPES = ["kit", "file", "video", "consultation", "service", "free"] as const;
export const PRODUCT_STATUSES = ["draft", "published", "archived"] as const;
export const PRODUCT_LEVELS = ["provider", "instructor"] as const;
export const CONTENT_KINDS = [
  "slides",
  "form",
  "checklist",
  "template",
  "record",
  "guide",
  "video",
  "other",
] as const;
export const VIDEO_PROVIDERS = ["youtube_unlisted", "bunny", "url"] as const;

export const categories = mysqlTable("categories", {
  id: id(),
  slug: varchar({ length: 128 }).notNull().unique(),
  nameAr: varchar({ length: 255 }).notNull(),
  nameEn: varchar({ length: 255 }),
  family: mysqlEnum(CATEGORY_FAMILIES).notNull(),
  sort: smallint().notNull().default(0),
  createdAt: createdAt(),
  updatedAt: updatedAt(),
});

export const products = mysqlTable(
  "products",
  {
    id: id(),
    slug: varchar({ length: 191 }).notNull().unique(),
    type: mysqlEnum(PRODUCT_TYPES).notNull(),
    level: mysqlEnum(PRODUCT_LEVELS), // provider / instructor filter on /shop; null when not applicable
    categoryId: ref()
      .notNull()
      .references(() => categories.id, { onDelete: "restrict" }),
    titleAr: varchar({ length: 255 }).notNull(),
    titleEn: varchar({ length: 255 }),
    shortDescAr: varchar({ length: 500 }),
    shortDescEn: varchar({ length: 500 }),
    descriptionAr: json().$type<TiptapDoc>(),
    descriptionEn: json().$type<TiptapDoc>(),
    audienceAr: text(),
    audienceEn: text(),
    /** Halalas. The genuine price the product sells for (or sold for, when on sale). */
    regularPrice: money().notNull(),
    /** Halalas. Only set when the product is genuinely discounted from regularPrice (§10). */
    salePrice: money(),
    currency: varchar({ length: 3 }).notNull().default("SAR"),
    status: mysqlEnum(PRODUCT_STATUSES).notNull().default("draft"),
    isFeatured: boolean().notNull().default(false),
    seoTitleAr: varchar({ length: 255 }),
    seoTitleEn: varchar({ length: 255 }),
    seoDescriptionAr: varchar({ length: 320 }),
    seoDescriptionEn: varchar({ length: 320 }),
    ogImage: varchar({ length: 512 }),
    sort: smallint().notNull().default(0),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [
    index("products_status_sort_idx").on(t.status, t.sort),
    index("products_category_idx").on(t.categoryId),
    index("products_featured_idx").on(t.isFeatured),
  ],
);

/** "What's inside the bag" (§3.3). Never invented: filled by the owner in admin. */
export const productContents = mysqlTable(
  "product_contents",
  {
    id: id(),
    productId: ref()
      .notNull()
      .references(() => products.id, { onDelete: "cascade" }),
    titleAr: varchar({ length: 255 }).notNull(),
    titleEn: varchar({ length: 255 }),
    kind: mysqlEnum(CONTENT_KINDS).notNull(),
    count: smallint({ unsigned: true }), // pages / slides
    previewImage: varchar({ length: 512 }),
    sort: smallint().notNull().default(0),
  },
  (t) => [index("product_contents_product_idx").on(t.productId, t.sort)],
);

/** Deliverable files in the private R2 bucket. */
export const productFiles = mysqlTable(
  "product_files",
  {
    id: id(),
    productId: ref()
      .notNull()
      .references(() => products.id, { onDelete: "cascade" }),
    r2Key: varchar({ length: 512 }).notNull().unique(),
    filename: varchar({ length: 255 }).notNull(),
    size: bigint({ mode: "number", unsigned: true }).notNull(),
    mime: varchar({ length: 128 }).notNull(),
    version: int({ unsigned: true }).notNull().default(1),
    createdAt: createdAt(),
  },
  (t) => [index("product_files_product_idx").on(t.productId)],
);

export const productVideos = mysqlTable(
  "product_videos",
  {
    id: id(),
    productId: ref()
      .notNull()
      .references(() => products.id, { onDelete: "cascade" }),
    provider: mysqlEnum(VIDEO_PROVIDERS).notNull(),
    videoRef: varchar({ length: 512 }).notNull(),
    durationSeconds: int({ unsigned: true }),
    sort: smallint().notNull().default(0),
  },
  (t) => [index("product_videos_product_idx").on(t.productId)],
);

export const productFaqs = mysqlTable(
  "product_faqs",
  {
    id: id(),
    productId: ref()
      .notNull()
      .references(() => products.id, { onDelete: "cascade" }),
    qAr: varchar({ length: 500 }).notNull(),
    qEn: varchar({ length: 500 }),
    aAr: text().notNull(),
    aEn: text(),
    sort: smallint().notNull().default(0),
  },
  (t) => [index("product_faqs_product_idx").on(t.productId, t.sort)],
);

export const categoriesRelations = relations(categories, ({ many }) => ({
  products: many(products),
}));

export const productsRelations = relations(products, ({ one, many }) => ({
  category: one(categories, { fields: [products.categoryId], references: [categories.id] }),
  contents: many(productContents),
  files: many(productFiles),
  videos: many(productVideos),
  faqs: many(productFaqs),
}));

export const productContentsRelations = relations(productContents, ({ one }) => ({
  product: one(products, { fields: [productContents.productId], references: [products.id] }),
}));
export const productFilesRelations = relations(productFiles, ({ one }) => ({
  product: one(products, { fields: [productFiles.productId], references: [products.id] }),
}));
export const productVideosRelations = relations(productVideos, ({ one }) => ({
  product: one(products, { fields: [productVideos.productId], references: [products.id] }),
}));
export const productFaqsRelations = relations(productFaqs, ({ one }) => ({
  product: one(products, { fields: [productFaqs.productId], references: [products.id] }),
}));
