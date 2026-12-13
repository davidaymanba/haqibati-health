import { z } from "zod";

import { idField, optSarField, toWesternDigits } from "./common";

// ── Coupons ─────────────────────────────────────────────────────────────────

const dayOrBlank = z
  .string()
  .trim()
  .refine((v) => v === "" || /^\d{4}-\d{2}-\d{2}$/.test(v), "date");

const optCount = z
  .string()
  .trim()
  .transform(toWesternDigits)
  .refine((v) => v === "" || /^\d{1,7}$/.test(v), "number")
  .transform((v) => (v === "" ? null : Number(v)))
  .refine((v) => v === null || v >= 1, "range");

/**
 * Coupon form. `value` is typed as text: a percentage (1–100) or an amount in SAR, depending
 * on `type`; the server turns it into `percent` or halalas. Dates are Riyadh days: valid from
 * the start of `startsOn` to the end of `endsOn`.
 */
export const couponSchema = z
  .object({
    id: idField.optional(),
    code: z
      .string()
      .trim()
      .toUpperCase()
      .min(3, "required")
      .max(32, "tooLong")
      .regex(/^[A-Z0-9][A-Z0-9_-]*$/, "code"),
    type: z.enum(["percent", "fixed"]),
    value: z.string().trim().transform(toWesternDigits),
    minTotal: optSarField,
    maxUses: optCount,
    startsOn: dayOrBlank,
    endsOn: dayOrBlank,
    productScope: z.array(idField).max(200),
    isActive: z.boolean(),
  })
  .superRefine((c, ctx) => {
    if (c.type === "percent") {
      if (!/^\d{1,3}$/.test(c.value) || Number(c.value) < 1 || Number(c.value) > 100) {
        ctx.addIssue({ code: "custom", message: "percent", path: ["value"] });
      }
    } else if (!/^\d{1,7}(?:\.\d{1,2})?$/.test(c.value) || Number(c.value) <= 0) {
      ctx.addIssue({ code: "custom", message: "price", path: ["value"] });
    }
    if (c.startsOn && c.endsOn && c.endsOn < c.startsOn) {
      ctx.addIssue({ code: "custom", message: "dateOrder", path: ["endsOn"] });
    }
  });
export type CouponInput = z.input<typeof couponSchema>;

export const couponActiveSchema = z.object({ id: idField, isActive: z.boolean() });

// ── Redirects ───────────────────────────────────────────────────────────────

/** Paths the site owns: a redirect from them would break the admin, APIs or assets. */
const RESERVED = /^\/(admin|api|_next)(\/|$)/i;

export const redirectSchema = z.object({
  id: idField.optional(),
  fromPath: z
    .string()
    .trim()
    .min(2, "required")
    .max(700, "tooLong")
    .refine((v) => v.startsWith("/") && !/\s/.test(v), "path")
    .refine((v) => !RESERVED.test(v), "reservedPath"),
  toPath: z
    .string()
    .trim()
    .min(1, "required")
    .max(700, "tooLong")
    .refine(
      (v) => (v.startsWith("/") && !v.startsWith("//")) || /^https:\/\/\S+$/.test(v),
      "target",
    )
    .refine((v) => !/\s/.test(v), "target"),
  code: z.coerce
    .number()
    .pipe(z.union([z.literal(301), z.literal(302), z.literal(307), z.literal(308)])),
});
export type RedirectInput = z.input<typeof redirectSchema>;
