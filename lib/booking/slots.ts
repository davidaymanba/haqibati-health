import { addDays, riyadhDay, riyadhToUtc, weekdayOf } from "./time";

/**
 * Slot generation (§7.5): 60-minute slots from the owner's weekly availability (Riyadh wall
 * clock), minus blocked dates, past slots and the minimum notice. Pure: the database layer
 * (lib/booking/hold.ts) subtracts slots that are held, booked or blocked.
 */

export const SLOT_MINUTES = 60;
export const HOLD_MINUTES = 15;
/** TODO(content): confirm with Ali. How far ahead customers can book, and the minimum notice. */
export const BOOKING_WINDOW_DAYS = 60;
export const MIN_NOTICE_HOURS = 24;

export type AvailabilityRule = {
  weekday: number;
  startMinute: number;
  endMinute: number;
  isActive: boolean;
};

export function generateSlotStarts(input: {
  rules: AvailabilityRule[];
  blockedDays: Set<string>;
  now: Date;
  days?: number;
  minNoticeHours?: number;
}): Date[] {
  const days = input.days ?? BOOKING_WINDOW_DAYS;
  const earliest = input.now.getTime() + (input.minNoticeHours ?? MIN_NOTICE_HOURS) * 3600_000;
  const today = riyadhDay(input.now);
  const seen = new Set<number>();
  const out: Date[] = [];
  for (let d = 0; d <= days; d++) {
    const day = addDays(today, d);
    if (input.blockedDays.has(day)) continue;
    const weekday = weekdayOf(day);
    for (const rule of input.rules) {
      if (!rule.isActive || rule.weekday !== weekday) continue;
      for (let m = rule.startMinute; m + SLOT_MINUTES <= rule.endMinute; m += SLOT_MINUTES) {
        const start = riyadhToUtc(day, m);
        const t = start.getTime();
        if (t < earliest || seen.has(t)) continue;
        seen.add(t);
        out.push(start);
      }
    }
  }
  return out.sort((a, b) => a.getTime() - b.getTime());
}

/** Groups slot starts by Riyadh calendar day, in order. */
export function groupByDay(starts: Date[]): { day: string; starts: Date[] }[] {
  const map = new Map<string, Date[]>();
  for (const s of starts) {
    const day = riyadhDay(s);
    map.set(day, [...(map.get(day) ?? []), s]);
  }
  return [...map.entries()].map(([day, list]) => ({ day, starts: list }));
}
