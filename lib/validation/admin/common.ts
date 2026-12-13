import { z } from "zod";

import { sarToHalalas } from "@/lib/money";

/**
 * Field schemas shared by admin forms (client, via zodResolver) and admin actions (server).
 * Error messages are i18n keys under `Admin.validation`; the forms translate them.
 */
export const reqText = (max: number) => z.string().trim().min(1, "required").max(max, "tooLong");

/** Optional text: blank becomes null, so "no English yet" is stored as NULL (missing translation). */
export const optText = (max: number) =>
  z
    .string()
    .trim()
    .max(max, "tooLong")
    .nullish()
    .transform((v) => (v ? v : null));

export const slugField = z
  .string()
  .trim()
  .toLowerCase()
  .min(2, "required")
  .max(120, "tooLong")
  .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, "slug");

/** SAR typed by a person ("299", "299.5", "١٢٠") → halalas. Arabic-Indic digits are accepted. */
export function toWesternDigits(text: string): string {
  return text
    .replace(/[٠-٩]/g, (d) => String(d.charCodeAt(0) - 0x0660))
    .replace(/[۰-۹]/g, (d) => String(d.charCodeAt(0) - 0x06f0))
    .replace(/[٫,]/g, ".");
}

export const sarField = z
  .string()
  .trim()
  .transform(toWesternDigits)
  .refine((v) => /^\d{1,7}(?:\.\d{1,2})?$/.test(v), "price")
  .transform((v) => sarToHalalas(v));

export const optSarField = z
  .string()
  .trim()
  .nullish()
  .transform((v) => (v ? toWesternDigits(v) : null))
  .refine((v) => v === null || /^\d{1,7}(?:\.\d{1,2})?$/.test(v), "price")
  .transform((v) => (v === null ? null : sarToHalalas(v)));

/** An uploaded public image (/api/media/…) or an https URL. */
export const imageUrlField = z
  .string()
  .trim()
  .max(512, "tooLong")
  .refine(
    (v) =>
      v === "" ||
      /^\/api\/media\/[a-z]+\/[0-9a-f-]{36}\.(png|jpe?g|webp)$/.test(v) ||
      /^https:\/\/\S+$/.test(v),
    "url",
  )
  .nullish()
  .transform((v) => (v ? v : null));

/** Tiptap JSON from the admin editor, limited to the nodes RichText renders, and to 200 KB. */
const ALLOWED_NODES = new Set([
  "doc",
  "paragraph",
  "text",
  "heading",
  "bulletList",
  "orderedList",
  "listItem",
  "hardBreak",
]);
const ALLOWED_MARKS = new Set(["bold", "italic", "link"]);

type RawNode = { type?: unknown; content?: unknown; marks?: unknown };

function validNode(node: unknown, depth: number): boolean {
  if (depth > 12 || !node || typeof node !== "object") return false;
  const n = node as RawNode;
  if (typeof n.type !== "string" || !ALLOWED_NODES.has(n.type)) return false;
  if (n.marks !== undefined) {
    if (!Array.isArray(n.marks)) return false;
    if (!n.marks.every((m) => ALLOWED_MARKS.has((m as { type?: string })?.type ?? "")))
      return false;
  }
  if (n.content === undefined) return true;
  return Array.isArray(n.content) && n.content.every((c) => validNode(c, depth + 1));
}

export const tiptapField = z
  .unknown()
  .refine(
    (doc) =>
      doc === null || doc === undefined || (validNode(doc, 0) && (doc as RawNode).type === "doc"),
    "richText",
  )
  .refine((doc) => JSON.stringify(doc ?? null).length <= 200_000, "tooLong")
  .transform((doc) => {
    const d = doc as { type: "doc"; content?: unknown[] } | null | undefined;
    return d && d.content?.some((c) => JSON.stringify(c).includes('"text"')) ? d : null;
  });

export const idField = z.uuid();
