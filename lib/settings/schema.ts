import { z } from "zod";

/**
 * Typed view of the `site_settings` key/value table (edited in admin, Phase 5).
 * Every key is optional: an unset value hides what depends on it (social links, stats, …),
 * so nothing is ever invented to fill the gap (§10).
 */
const e164 = z.string().regex(/^\+[1-9]\d{7,14}$/, "E.164, e.g. +966554889296");

export const SOCIAL_NETWORKS = [
  "instagram",
  "x",
  "tiktok",
  "snapchat",
  "youtube",
  "linkedin",
] as const;

export const settingsSchema = z.object({
  "contact.phone": e164.optional(),
  "contact.whatsapp": e164.optional(),
  "contact.email": z.email().optional(),
  social: z.partialRecord(z.enum(SOCIAL_NETWORKS), z.url()).optional(),
  /** Site-wide announcement bar (§8 Settings). Shown above the header while set. */
  announcement: z
    .object({
      textAr: z.string().min(1).max(200),
      textEn: z.string().max(200).nullable().optional(),
      href: z
        .string()
        .max(500)
        .refine((v) => /^\/[^/]/.test(v) || v === "/" || /^https:\/\/\S+$/.test(v))
        .nullable()
        .optional(),
    })
    .optional(),
  /** Monitor-style stats on the home page (§3.4). Real numbers only; hidden when empty. */
  stats: z
    .array(
      z.object({
        key: z.string().min(1),
        monitorLabel: z.string().min(1).max(8), // "HR", "SpO₂", …
        labelAr: z.string().min(1),
        labelEn: z.string().nullable().optional(),
        value: z.number().int().nonnegative(),
        suffix: z.string().max(4).optional(), // "+", "%"
      }),
    )
    .optional(),
});

export type Settings = z.infer<typeof settingsSchema>;
export type SettingKey = keyof Settings;

/**
 * Parses raw rows key by key: one malformed value is dropped (and reported) instead of
 * taking the whole site down.
 */
export function parseSettings(rows: { key: string; value: unknown }[]): {
  settings: Settings;
  invalid: string[];
} {
  const settings: Record<string, unknown> = {};
  const invalid: string[] = [];
  const shape = settingsSchema.shape;
  for (const { key, value } of rows) {
    if (!(key in shape)) continue;
    const result = shape[key as SettingKey].safeParse(value);
    if (result.success) settings[key] = result.data;
    else invalid.push(key);
  }
  return { settings: settings as Settings, invalid };
}

/** "+966554889296" → "+966 55 488 9296" (Saudi mobile grouping; others are left as is). */
export function formatPhone(e164Value: string): string {
  const sa = /^\+966(5\d)(\d{3})(\d{4})$/.exec(e164Value);
  return sa ? `+966 ${sa[1]} ${sa[2]} ${sa[3]}` : e164Value;
}

/** wa.me wants the number without "+". */
export function whatsappUrl(e164Value: string, text?: string): string {
  const base = `https://wa.me/${e164Value.slice(1)}`;
  return text ? `${base}?text=${encodeURIComponent(text)}` : base;
}
