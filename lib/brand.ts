import type { Locale } from "@/i18n/routing";

/**
 * The single canonical brand name. Confirmed by the owner on 2026-12-10.
 * Never spell the brand name anywhere else — import it from here.
 */
export const BRAND = {
  ar: "حقيبتي الصحية",
  en: "Haqibati Health",
} as const satisfies Record<Locale, string>;

export const SITE_DOMAIN = "haqibatihealth.com";
