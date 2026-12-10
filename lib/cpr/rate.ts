/**
 * CPR rhythm test maths (§3.2). Pure: timestamps in, numbers out.
 * Target: 100–120 compressions per minute (AHA 2020), i.e. 500–600 ms between presses.
 */
export const TARGET_MIN = 100;
export const TARGET_MAX = 120;
export const TOTAL_COMPRESSIONS = 30;
/** Rolling window for the live rate: the last few intervals react quickly but don't jitter. */
export const LIVE_WINDOW = 5;
/** Presses closer than this are treated as a double-tap/bounce, not a compression. */
export const MIN_INTERVAL_MS = 200;
/** A pause longer than this restarts the rhythm (the live rate would be meaningless). */
export const MAX_INTERVAL_MS = 2000;

export type Zone = "slow" | "good" | "fast";

function intervals(timestamps: readonly number[]): number[] {
  const out: number[] = [];
  for (let i = 1; i < timestamps.length; i++) out.push(timestamps[i]! - timestamps[i - 1]!);
  return out;
}

/** Compressions per minute over the last `window` intervals, or null with fewer than 2 presses. */
export function liveRate(timestamps: readonly number[], window = LIVE_WINDOW): number | null {
  const recent = intervals(timestamps).slice(-window);
  if (recent.length === 0) return null;
  const mean = recent.reduce((a, b) => a + b, 0) / recent.length;
  return Math.round(60_000 / mean);
}

export function zoneOf(rate: number): Zone {
  if (rate < TARGET_MIN) return "slow";
  if (rate > TARGET_MAX) return "fast";
  return "good";
}

/**
 * Whether a new press should be recorded, and whether it restarts the sequence.
 * Bounces are ignored; a long pause starts over from this press.
 */
export function acceptPress(
  timestamps: readonly number[],
  now: number,
): { accept: boolean; restart: boolean } {
  const last = timestamps.at(-1);
  if (last === undefined) return { accept: true, restart: false };
  const gap = now - last;
  if (gap < MIN_INTERVAL_MS) return { accept: false, restart: false };
  return { accept: true, restart: gap > MAX_INTERVAL_MS };
}

export type Grade = "excellent" | "unsteady" | "slow" | "fast";

export type CprResult = {
  rate: number;
  zone: Zone;
  /** Share of intervals inside 100–120/min, 0–100. */
  consistency: number;
  grade: Grade;
};

/** Final result over the whole run. Needs at least 2 presses. */
export function scoreRun(timestamps: readonly number[]): CprResult | null {
  const all = intervals(timestamps);
  if (all.length === 0) return null;
  const mean = all.reduce((a, b) => a + b, 0) / all.length;
  const rate = Math.round(60_000 / mean);
  const inRange = all.filter((ms) => {
    const r = 60_000 / ms;
    return r >= TARGET_MIN && r <= TARGET_MAX;
  }).length;
  const consistency = Math.round((inRange / all.length) * 100);
  const zone = zoneOf(rate);
  const grade: Grade =
    zone === "slow"
      ? "slow"
      : zone === "fast"
        ? "fast"
        : consistency >= 70
          ? "excellent"
          : "unsteady";
  return { rate, zone, consistency, grade };
}

/** Position of a rate on the gauge (60–160/min), 0–1, clamped. */
export function gaugePosition(rate: number, min = 60, max = 160): number {
  return Math.min(1, Math.max(0, (rate - min) / (max - min)));
}

/** Highest rate the test can produce (presses closer than MIN_INTERVAL_MS are ignored). */
export const MAX_SHARE_RATE = Math.round(60_000 / MIN_INTERVAL_MS);
/** Lowest rate the test can produce (a pause over MAX_INTERVAL_MS restarts the run). */
export const MIN_SHARE_RATE = Math.round(60_000 / MAX_INTERVAL_MS);

/** Rate from a share URL segment (/rhythm/110), or null if it isn't one the test could produce. */
export function parseShareRate(segment: string): number | null {
  if (!/^\d{1,3}$/.test(segment)) return null;
  const rate = Number(segment);
  return rate >= MIN_SHARE_RATE && rate <= MAX_SHARE_RATE ? rate : null;
}
