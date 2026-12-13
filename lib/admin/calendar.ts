import { addDays, riyadhDay, weekdayOf } from "@/lib/booking/time";

/**
 * Admin consultations calendar (pure). Merges the weekly schedule with the slot rows: a time
 * can be open (bookable), held (someone is paying), booked, blocked by the owner, or past.
 * Booked slots outside today's schedule (hours changed later) still show.
 */

export type SlotKind = "open" | "held" | "booked" | "blocked" | "past";

export type CalendarBooking = {
  id: string;
  name: string | null;
  status: "pending" | "confirmed" | "done" | "no_show" | "cancelled";
};

export type CalendarSlotRow = {
  startsAt: Date;
  status: "open" | "held" | "booked" | "blocked";
  holdExpiresAt: Date | null;
  booking: CalendarBooking | null;
};

export type CalendarEntry = { startsAt: Date; kind: SlotKind; booking: CalendarBooking | null };
export type CalendarDay = { day: string; entries: CalendarEntry[] };

export type CalendarView = "week" | "month";

/** First day shown and number of days for a view around `day` (weeks start on Sunday). */
export function calendarRange(view: CalendarView, day: string): { from: string; days: number } {
  if (view === "week") return { from: addDays(day, -weekdayOf(day)), days: 7 };
  const first = `${day.slice(0, 7)}-01`;
  const from = addDays(first, -weekdayOf(first));
  const nextMonth = `${addDays(first, 31).slice(0, 7)}-01`; // first + 31 days is always next month
  const last = addDays(nextMonth, -1);
  const to = addDays(last, 6 - weekdayOf(last));
  return { from, days: Math.round((Date.parse(to) - Date.parse(from)) / 86_400_000) + 1 };
}

/** The `day` of the previous / next period, for navigation. */
export function shiftPeriod(view: CalendarView, day: string, step: -1 | 1): string {
  if (view === "week") return addDays(day, 7 * step);
  const [y, m] = day.split("-").map(Number);
  const d = new Date(Date.UTC(y!, m! - 1 + step, 1));
  return d.toISOString().slice(0, 10);
}

export function buildCalendar(input: {
  from: string;
  days: number;
  scheduled: Date[];
  rows: CalendarSlotRow[];
  now: Date;
}): CalendarDay[] {
  const byTime = new Map<number, CalendarEntry>();
  const nowMs = input.now.getTime();
  for (const s of input.scheduled) {
    byTime.set(s.getTime(), {
      startsAt: s,
      kind: s.getTime() < nowMs ? "past" : "open",
      booking: null,
    });
  }
  for (const r of input.rows) {
    const t = r.startsAt.getTime();
    const heldLive = r.status === "held" && r.holdExpiresAt && r.holdExpiresAt.getTime() > nowMs;
    let kind: SlotKind;
    if (r.status === "booked") kind = "booked";
    else if (r.status === "blocked") kind = "blocked";
    else if (heldLive) kind = "held";
    else if (!byTime.has(t))
      continue; // a freed slot outside the schedule: nothing to show
    else kind = t < nowMs ? "past" : "open";
    byTime.set(t, { startsAt: r.startsAt, kind, booking: kind === "open" ? null : r.booking });
  }
  const days: CalendarDay[] = [];
  const index = new Map<string, CalendarEntry[]>();
  for (let i = 0; i < input.days; i++) {
    const day = addDays(input.from, i);
    const entries: CalendarEntry[] = [];
    index.set(day, entries);
    days.push({ day, entries });
  }
  for (const entry of [...byTime.values()].sort(
    (a, b) => a.startsAt.getTime() - b.startsAt.getTime(),
  )) {
    index.get(riyadhDay(entry.startsAt))?.push(entry);
  }
  return days;
}
