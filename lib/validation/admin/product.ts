import { z } from "zod";

import {
  CATEGORY_FAMILIES,
  CONTENT_KINDS,
  PRODUCT_LEVELS,
  PRODUCT_STATUSES,
  PRODUCT_TYPES,
  VIDEO_PROVIDERS,
} from "@/db/schema/enums";

import {
  idField,
  imageUrlField,
  optSarField,
  optText,
  reqText,
  sarField,
  slugField,
  tiptapField,
} from "./common";

export const newProductSchema = z.object({
  titleAr: reqText(255),
  slug: slugField,
  type: z.enum(PRODUCT_TYPES),
  categoryId: idField,
});

export const productSchema = z
  .object({
    id: idField,
    slug: slugField,
    type: z.enum(PRODUCT_TYPES),
    level: z
      .enum(PRODUCT_LEVELS)
      .nullish()
      .or(z.literal(""))
      .transform((v) => v || null),
    categoryId: idField,
    titleAr: reqText(255),
    titleEn: optText(255),
    shortDescAr: optText(500),
    shortDescEn: optText(500),
    descriptionAr: tiptapField,
    descriptionEn: tiptapField,
    audienceAr: optText(5000),
    audienceEn: optText(5000),
    regularPrice: sarField,
    salePrice: optSarField,
    status: z.enum(PRODUCT_STATUSES),
    isFeatured: z.boolean(),
    seoTitleAr: optText(255),
    seoTitleEn: optText(255),
    seoDescriptionAr: optText(320),
    seoDescriptionEn: optText(320),
    ogImage: imageUrlField,
    /** updatedAt the form was loaded with: a stale save is refused (two people editing). */
    loadedAt: z.iso.datetime(),
  })
  .refine((p) => p.salePrice === null || p.salePrice < p.regularPrice, {
    path: ["salePrice"],
    message: "saleBelowRegular",
  })
  .refine((p) => p.type !== "free" || p.regularPrice === 0, {
    path: ["regularPrice"],
    message: "freeIsZero",
  });

export type ProductInput = z.input<typeof productSchema>;

export const contentItemSchema = z.object({
  titleAr: reqText(255),
  titleEn: optText(255),
  kind: z.enum(CONTENT_KINDS),
  count: z
    .union([z.number(), z.string()])
    .nullish()
    .transform((v) => (v === "" || v === null || v === undefined ? null : Number(v)))
    .refine((v) => v === null || (Number.isInteger(v) && v >= 0 && v <= 10_000), "number"),
  previewImage: imageUrlField,
});

export const faqItemSchema = z.object({
  qAr: reqText(500),
  qEn: optText(500),
  aAr: reqText(5000),
  aEn: optText(5000),
});

export const videoItemSchema = z.object({
  provider: z.enum(VIDEO_PROVIDERS),
  videoRef: reqText(512),
  durationMinutes: z
    .union([z.number(), z.string()])
    .nullish()
    .transform((v) => (v === "" || v === null || v === undefined ? null : Number(v)))
    .refine((v) => v === null || (Number.isInteger(v) && v >= 0 && v <= 6000), "number"),
});

export const listSchema = <T extends z.ZodType>(item: T) =>
  z.object({ productId: idField, items: z.array(item).max(100) });

export const categorySchema = z.object({
  id: idField.optional(),
  slug: slugField,
  nameAr: reqText(255),
  nameEn: optText(255),
  family: z.enum(CATEGORY_FAMILIES),
});
