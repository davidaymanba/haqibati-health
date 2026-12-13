import { describe, expect, it } from "vitest";

import { buildCalendar, calendarRange, shiftPeriod } from "@/lib/admin/calendar";

const at = (iso: string) => new Date(iso);

describe("calendarRange", () => {
  it("starts weeks on Sunday", () => {
    // 2026-12-16 is a Wednesday.
    expect(calendarRange("week", "2026-12-16")).toEqual({ from: "2026-12-13", days: 7 });
    expect(calendarRange("week", "2026-12-13")).toEqual({ from: "2026-12-13", days: 7 });
  });

  it("covers whole weeks around the month", () => {
    // December 2026: the 1st is a Tuesday, the 31st a Thursday.
    expect(calendarRange("month", "2026-12-20")).toEqual({ from: "2026-11-29", days: 35 });
    // February 2026: Sunday 1st to Saturday 28th, exactly four weeks.
    expect(calendarRange("month", "2026-02-10")).toEqual({ from: "2026-02-01", days: 28 });
  });

  it("moves by week or month", () => {
    expect(shiftPeriod("week", "2026-12-16", 1)).toBe("2026-12-23");
    expect(shiftPeriod("month", "2026-12-16", 1)).toBe("2027-01-01");
    expect(shiftPeriod("month", "2026-01-31", -1)).toBe("2025-12-01");
  });
});

describe("buildCalendar", () => {
  const now = at("2026-12-14T12:00:00Z"); // Monday 15:00 Riyadh
  const scheduled = [
    at("2026-12-14T11:00:00Z"), // Mon 14:00 Riyadh, already past
    at("2026-12-14T14:00:00Z"), // Mon 17:00
    at("2026-12-14T15:00:00Z"), // Mon 18:00
    at("2026-12-14T16:00:00Z"), // Mon 19:00
  ];

  it("merges schedule and slot rows by state", () => {
    const booking = { id: "b1", name: "سارة", status: "confirmed" as const };
    const days = buildCalendar({
      from: "2026-12-13",
      days: 7,
      scheduled,
      now,
      rows: [
        { startsAt: scheduled[1]!, status: "booked", holdExpiresAt: null, booking },
        {
          startsAt: scheduled[2]!,
          status: "held",
          holdExpiresAt: at("2026-12-14T12:10:00Z"),
          booking: null,
        },
        // An expired hold shows as open.
        {
          startsAt: scheduled[3]!,
          status: "held",
          holdExpiresAt: at("2026-12-14T11:50:00Z"),
          booking: null,
        },
        // A booking outside today's schedule (hours changed later) still shows.
        {
          startsAt: at("2026-12-15T06:00:00Z"),
          status: "booked",
          holdExpiresAt: null,
          booking: { ...booking, id: "b2" },
        },
      ],
    });
    expect(days).toHaveLength(7);
    const monday = days.find((d) => d.day === "2026-12-14")!;
    expect(monday.entries.map((e) => e.kind)).toEqual(["past", "booked", "held", "open"]);
    expect(monday.entries[1]!.booking?.id).toBe("b1");
    const tuesday = days.find((d) => d.day === "2026-12-15")!;
    expect(tuesday.entries.map((e) => [e.kind, e.booking?.id])).toEqual([["booked", "b2"]]);
  });

  it("places slots on their Riyadh day, not the UTC day", () => {
    // 22:00 UTC Monday = 01:00 Tuesday in Riyadh.
    const late = at("2026-12-14T22:00:00Z");
    const days = buildCalendar({ from: "2026-12-13", days: 7, scheduled: [late], rows: [], now });
    expect(days.find((d) => d.day === "2026-12-15")!.entries).toHaveLength(1);
    expect(days.find((d) => d.day === "2026-12-14")!.entries).toHaveLength(0);
  });
});
