import { z } from "zod";

import { idField, optText } from "./common";

/** "HH:MM" (Riyadh wall clock) → minutes since midnight. */
export function minutesOf(value: string): number {
  const [h, m] = value.split(":").map(Number);
  return h! * 60 + m!;
}

/** Minutes since midnight → "HH:MM" (for the editor's time inputs). */
export function hhmm(minutes: number): string {
  return `${String(Math.floor(minutes / 60)).padStart(2, "0")}:${String(minutes % 60).padStart(2, "0")}`;
}

const timeField = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, "time");

export const availabilityRuleSchema = z
  .object({
    weekday: z.coerce.number().int().min(0).max(6),
    start: timeField,
    end: timeField,
    isActive: z.boolean(),
  })
  .refine((r) => minutesOf(r.end) - minutesOf(r.start) >= 60, {
    message: "rangeTooShort",
    path: ["end"],
  });

/** The whole weekly schedule, replaced at once. Ranges on the same day must not overlap. */
export const availabilitySchema = z
  .object({ rules: z.array(availabilityRuleSchema).max(50, "tooMany") })
  .superRefine(({ rules }, ctx) => {
    rules.forEach((r, i) => {
      const overlaps = rules.some(
        (o, j) =>
          j < i &&
          o.weekday === r.weekday &&
          minutesOf(r.start) < minutesOf(o.end) &&
          minutesOf(o.start) < minutesOf(r.end),
      );
      if (overlaps)
        ctx.addIssue({ code: "custom", message: "overlap", path: ["rules", i, "start"] });
    });
  });
export type AvailabilityInput = z.input<typeof availabilitySchema>;

export const dayField = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "date");

export const blockedDateSchema = z.object({ day: dayField, reason: optText(255) });

/** A slot start as an ISO instant (the calendar sends `Date.toISOString()`). */
const instantField = z.iso.datetime().transform((v) => new Date(v));

export const slotSchema = z.object({ startsAt: instantField });

export const meetingLinkSchema = z.object({
  id: idField,
  meetingLink: z
    .string()
    .trim()
    .max(512, "tooLong")
    .refine((v) => v === "" || /^https:\/\/[^\s]+$/.test(v), "httpsUrl"),
});

export const rescheduleSchema = z.object({
  id: idField,
  startsAt: instantField,
  notify: z.boolean().default(true),
});

export const bookingStatusSchema = z.object({
  id: idField,
  status: z.enum(["done", "no_show"]),
});
