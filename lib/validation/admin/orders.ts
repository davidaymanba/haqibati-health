import { z } from "zod";

import { idField } from "./common";

/** A written reason is required for money-affecting manual changes (§8: logged). */
export const reasonField = z.string().trim().min(5, "required").max(1000, "tooLong");

export const orderReasonSchema = z.object({ id: idField, reason: reasonField });

export const grantUpdateSchema = z.object({
  id: idField,
  maxDownloads: z.coerce.number().int("number").min(0, "range").max(1000, "range"),
  /** "YYYY-MM-DD" (Riyadh day, access until its end) or "" for no expiry. */
  expiresOn: z
    .string()
    .trim()
    .refine((v) => v === "" || /^\d{4}-\d{2}-\d{2}$/.test(v), "date"),
});
