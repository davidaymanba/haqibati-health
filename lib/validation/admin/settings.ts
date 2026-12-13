import { z } from "zod";

import { SOCIAL_NETWORKS } from "@/lib/settings/schema";

import { toWesternDigits } from "./common";

/**
 * Site settings form (§8 Settings). Blank fields remove the setting, which hides what depends
 * on it on the site (WhatsApp button, social icons, the announcement bar).
 */

/** "0554889296", "+966 55 488 9296", "٠٥٥…" → "+966554889296". Blank → null. */
const phoneField = z
  .string()
  .trim()
  .transform((v) => toWesternDigits(v).replace(/[\s()-]/g, ""))
  .transform((v) => (v.startsWith("05") && v.length === 10 ? `+966${v.slice(1)}` : v))
  .transform((v) => (v.startsWith("00") ? `+${v.slice(2)}` : v))
  .refine((v) => v === "" || /^\+[1-9]\d{7,14}$/.test(v), "phone")
  .transform((v) => v || null);

const optHttps = z
  .string()
  .trim()
  .max(500, "tooLong")
  .refine((v) => v === "" || /^https:\/\/\S+$/.test(v), "httpsUrl")
  .transform((v) => v || null);

export const settingsFormSchema = z
  .object({
    phone: phoneField,
    whatsapp: phoneField,
    email: z
      .string()
      .trim()
      .toLowerCase()
      .refine((v) => v === "" || z.email().safeParse(v).success, "email")
      .transform((v) => v || null),
    social: z.object(
      Object.fromEntries(SOCIAL_NETWORKS.map((n) => [n, optHttps])) as Record<
        (typeof SOCIAL_NETWORKS)[number],
        typeof optHttps
      >,
    ),
    announcement: z.object({
      enabled: z.boolean(),
      textAr: z.string().trim().max(200, "tooLong"),
      textEn: z.string().trim().max(200, "tooLong"),
      href: z
        .string()
        .trim()
        .max(500, "tooLong")
        .refine((v) => v === "" || /^\/([^/]|$)/.test(v) || /^https:\/\/\S+$/.test(v), "target"),
    }),
  })
  .superRefine((v, ctx) => {
    if (v.announcement.enabled && !v.announcement.textAr) {
      ctx.addIssue({ code: "custom", message: "required", path: ["announcement", "textAr"] });
    }
  });
export type SettingsFormInput = z.input<typeof settingsFormSchema>;
