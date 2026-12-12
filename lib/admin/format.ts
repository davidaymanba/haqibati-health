import { TIME_ZONE } from "@/lib/booking/time";

/**
 * Admin display formats. Arabic-Indic digits, like the rest of the Arabic UI (owner decision);
 * money goes through formatSar. Codes (order numbers, slugs, emails) are shown as-is.
 */
const LOCALE = "ar-SA-u-nu-arab";

export function formatDateTime(at: Date | null | undefined): string {
  if (!at) return "—";
  return new Intl.DateTimeFormat(LOCALE, {
    timeZone: TIME_ZONE,
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
  }).format(at);
}

export function formatDate(at: Date | null | undefined): string {
  if (!at) return "—";
  return new Intl.DateTimeFormat(LOCALE, {
    timeZone: TIME_ZONE,
    day: "numeric",
    month: "short",
    year: "numeric",
  }).format(at);
}

/** "YYYY-MM-DD" Riyadh day → "١٤ ديسمبر". */
export function formatDayKey(day: string): string {
  return new Intl.DateTimeFormat(LOCALE, {
    timeZone: "UTC",
    day: "numeric",
    month: "short",
  }).format(new Date(`${day}T00:00:00Z`));
}

export function formatNumber(n: number): string {
  return new Intl.NumberFormat(LOCALE).format(n);
}

export function formatPercent(ratio: number, signed = false): string {
  return new Intl.NumberFormat(LOCALE, {
    style: "percent",
    maximumFractionDigits: 1,
    signDisplay: signed ? "exceptZero" : "auto",
  }).format(ratio);
}
