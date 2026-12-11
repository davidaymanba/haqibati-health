import type { Locale } from "@/i18n/routing";

/**
 * Asia/Riyadh time helpers (§7.5). Saudi Arabia is UTC+3 all year (no daylight saving), so
 * wall-clock ↔ UTC conversion is a fixed offset. Dates are Gregorian; Arabic uses Arabic-Indic
 * digits like the rest of the site's text.
 */

export const TIME_ZONE = "Asia/Riyadh";
const OFFSET_MS = 3 * 60 * 60 * 1000;

/** "YYYY-MM-DD" (Riyadh calendar day) of an instant. */
export function riyadhDay(at: Date): string {
  return new Date(at.getTime() + OFFSET_MS).toISOString().slice(0, 10);
}

/** Weekday (0 = Sunday … 6 = Saturday) of a Riyadh calendar day "YYYY-MM-DD". */
export function weekdayOf(day: string): number {
  return new Date(`${day}T00:00:00Z`).getUTCDay();
}

/** The UTC instant of a Riyadh wall-clock time: day "YYYY-MM-DD" + minutes since midnight. */
export function riyadhToUtc(day: string, minute: number): Date {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(day)) throw new Error(`Invalid day: ${day}`);
  return new Date(Date.parse(`${day}T00:00:00Z`) + minute * 60_000 - OFFSET_MS);
}

/** Adds whole days to a calendar day string. */
export function addDays(day: string, days: number): string {
  return new Date(Date.parse(`${day}T00:00:00Z`) + days * 86_400_000).toISOString().slice(0, 10);
}

function intlLocale(locale: Locale): string {
  return locale === "ar" ? "ar-SA-u-ca-gregory-nu-arab" : "en-GB";
}

/** e.g. "الأحد، ١٤ ديسمبر ٢٠٢٦" / "Sunday, 14 December 2026". */
export function formatDay(at: Date, locale: Locale): string {
  return new Intl.DateTimeFormat(intlLocale(locale), {
    timeZone: TIME_ZONE,
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
  }).format(at);
}

/** e.g. "٧:٠٠ م" / "7:00 pm". */
export function formatTime(at: Date, locale: Locale): string {
  return new Intl.DateTimeFormat(intlLocale(locale), {
    timeZone: TIME_ZONE,
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
  }).format(at);
}

/** Day and time, with the time zone named so customers abroad are not misled. */
export function formatSlot(at: Date, locale: Locale): string {
  return `${formatDay(at, locale)} — ${formatTime(at, locale)}`;
}

/** Compact day label for pickers: "الأحد ١٤ ديسمبر" / "Sun 14 Dec". */
export function formatDayShort(at: Date, locale: Locale): string {
  return new Intl.DateTimeFormat(intlLocale(locale), {
    timeZone: TIME_ZONE,
    weekday: locale === "ar" ? "long" : "short",
    day: "numeric",
    month: locale === "ar" ? "long" : "short",
  }).format(at);
}
