import { addDays } from "@/lib/booking/time";

/**
 * Pure maths for the "Store Pulse" overview (§3.5). Days are Riyadh calendar days ("YYYY-MM-DD").
 */
export type DayTotal = { day: string; total: number };

/** `days` consecutive days ending on `endDay`, zero-filled where nothing was sold. */
export function dailySeries(rows: readonly DayTotal[], endDay: string, days: number): DayTotal[] {
  const byDay = new Map(rows.map((r) => [r.day, r.total]));
  return Array.from({ length: days }, (_, i) => {
    const day = addDays(endDay, i - days + 1);
    return { day, total: byDay.get(day) ?? 0 };
  });
}

export type PulseStatus = "healthy" | "weak" | "critical";

/**
 * Current period vs the one before. Healthy (green) unless revenue fell: more than 10% →
 * weak (amber), more than 30% → critical (red). No previous revenue counts as healthy.
 */
export function pulse(
  current: number,
  previous: number,
): { change: number | null; status: PulseStatus } {
  if (previous <= 0) return { change: null, status: "healthy" };
  const change = (current - previous) / previous;
  const status: PulseStatus = change < -0.3 ? "critical" : change < -0.1 ? "weak" : "healthy";
  return { change, status };
}

export function sum(series: readonly DayTotal[]): number {
  return series.reduce((acc, d) => acc + d.total, 0);
}

/**
 * ECG-style SVG path: a flat baseline with one heartbeat per day whose R-peak height is that
 * day's revenue (relative to the busiest day). A day with no sales stays flat.
 * Coordinates are in a `width × height` box, drawn left→right (the component mirrors it in RTL).
 */
export function ecgPath(values: readonly number[], width: number, height: number): string {
  if (values.length === 0) return "";
  const max = Math.max(...values);
  const base = height * 0.72;
  const amp = height * 0.66;
  const step = width / values.length;
  const r = (n: number) => Math.round(n * 10) / 10;
  let d = `M0 ${r(base)}`;
  values.forEach((value, i) => {
    const x = i * step;
    const h = max > 0 ? (value / max) * amp : 0;
    if (h <= 0) {
      d += ` L${r(x + step)} ${r(base)}`;
      return;
    }
    // P wave, Q dip, R peak, S dip, T wave, back to baseline.
    d += ` L${r(x + step * 0.2)} ${r(base)}`;
    d += ` Q${r(x + step * 0.27)} ${r(base - h * 0.08)} ${r(x + step * 0.34)} ${r(base)}`;
    d += ` L${r(x + step * 0.42)} ${r(base + h * 0.1)}`;
    d += ` L${r(x + step * 0.5)} ${r(base - h)}`;
    d += ` L${r(x + step * 0.58)} ${r(base + h * 0.16)}`;
    d += ` L${r(x + step * 0.64)} ${r(base)}`;
    d += ` Q${r(x + step * 0.76)} ${r(base - h * 0.14)} ${r(x + step * 0.88)} ${r(base)}`;
    d += ` L${r(x + step)} ${r(base)}`;
  });
  return d;
}

/** Share of free-order buyers who later paid for something, 0–1 (null when there are none). */
export function conversionRate(freeBuyers: number, convertedBuyers: number): number | null {
  return freeBuyers > 0 ? convertedBuyers / freeBuyers : null;
}
