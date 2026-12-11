import { z } from "zod";

import { emailField } from "./auth";

/**
 * Commerce schemas, shared by client forms and server actions (§11).
 * Error messages are keys under Forms.errors.*.
 */
const honeypot = z.string().max(0).optional().or(z.literal(""));

export const slugSchema = z.string().regex(/^[a-z0-9-]{1,191}$/);
export const idSchema = z.uuid();

/**
 * Phone: Saudi mobile numbers are normalized to +9665XXXXXXXX; other international numbers
 * (with a leading +) are accepted as typed (§7.1).
 */
export function normalizePhone(raw: string): string | null {
  const digits = raw
    .replace(/[\s()-]/g, "")
    .replace(/[٠-٩]/g, (d) => String(d.charCodeAt(0) - 0x660));
  const saudi = /^(?:\+?966|00966|0)?(5\d{8})$/.exec(digits);
  if (saudi) return `+966${saudi[1]}`;
  if (/^(?:\+|00)[1-9]\d{6,14}$/.test(digits)) return `+${digits.replace(/^(\+|00)/, "")}`;
  return null;
}

export const phoneField = z
  .string()
  .trim()
  .max(32, { error: "tooLong" })
  .refine((v) => normalizePhone(v) !== null, { error: "invalidPhone" });

export const couponField = z
  .string()
  .trim()
  .max(64, { error: "tooLong" })
  .regex(/^[A-Za-z0-9_-]*$/, { error: "invalidCoupon" })
  .optional()
  .or(z.literal(""));

export const checkoutSchema = z.object({
  name: z.string().trim().min(2, { error: "nameRequired" }).max(120, { error: "tooLong" }),
  email: emailField,
  phone: phoneField,
  coupon: couponField,
  website: honeypot,
});
export type CheckoutInput = z.infer<typeof checkoutSchema>;

export const bookingSchema = checkoutSchema.extend({
  topic: z.string().trim().min(5, { error: "topicRequired" }).max(500, { error: "tooLong" }),
  notes: z.string().trim().max(2000, { error: "tooLong" }).optional().or(z.literal("")),
});
export type BookingInput = z.infer<typeof bookingSchema>;

export const bookingRequestSchema = bookingSchema.extend({
  startsAt: z.iso.datetime({ offset: false }),
});
export type BookingRequestInput = z.infer<typeof bookingRequestSchema>;
