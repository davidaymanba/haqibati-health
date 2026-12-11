import { describe, expect, it } from "vitest";

import { buildIcs, escapeText, foldLine } from "@/lib/booking/ics";
import { addDays, formatSlot, riyadhDay, riyadhToUtc, weekdayOf } from "@/lib/booking/time";

describe("Riyadh time", () => {
  it("converts wall clock to UTC with the fixed +3 offset", () => {
    expect(riyadhToUtc("2026-12-13", 19 * 60).toISOString()).toBe("2026-12-13T16:00:00.000Z");
    // 01:00 Riyadh is the previous UTC day
    expect(riyadhToUtc("2026-12-13", 60).toISOString()).toBe("2026-12-12T22:00:00.000Z");
  });

  it("finds the Riyadh calendar day of an instant", () => {
    expect(riyadhDay(new Date("2026-12-12T21:30:00Z"))).toBe("2026-12-13");
    expect(riyadhDay(new Date("2026-12-12T20:59:59Z"))).toBe("2026-12-12");
  });

  it("weekday and day arithmetic", () => {
    expect(weekdayOf("2026-12-13")).toBe(0); // Sunday
    expect(addDays("2026-12-31", 1)).toBe("2027-01-01");
  });

  it("formats in Riyadh time with Arabic-Indic digits in Arabic", () => {
    const at = new Date("2026-12-13T16:00:00Z");
    expect(formatSlot(at, "ar")).toMatch(/[٠-٩]/);
    expect(formatSlot(at, "ar")).toContain("ديسمبر");
    expect(formatSlot(at, "en")).toContain("7:00");
    expect(formatSlot(at, "en")).toContain("Sunday");
  });
});

describe("ics", () => {
  it("escapes text", () => {
    expect(escapeText("a,b;c\\d\ne")).toBe("a\\,b\\;c\\\\d\\ne");
  });

  it("folds long lines without splitting characters", () => {
    const line = `SUMMARY:${"استشارة ".repeat(30)}`;
    const folded = foldLine(line);
    const encoder = new TextEncoder();
    for (const physical of folded.split("\r\n")) {
      expect(encoder.encode(physical).length).toBeLessThanOrEqual(75);
    }
    expect(folded.replace(/\r\n /g, "")).toBe(line);
  });

  it("builds a valid event in UTC", () => {
    const ics = buildIcs({
      uid: "booking-1@haqibatihealth.com",
      start: new Date("2026-12-13T16:00:00Z"),
      end: new Date("2026-12-13T17:00:00Z"),
      summary: "استشارة مع علي الدخيل",
      organizerName: "Haqibati Health",
      organizerEmail: "no-reply@haqibatihealth.com",
      attendeeEmail: "c@example.test",
      now: new Date("2026-12-11T10:00:00Z"),
    });
    expect(ics).toContain("DTSTART:20261213T160000Z");
    expect(ics).toContain("DTEND:20261213T170000Z");
    expect(ics).toContain("DTSTAMP:20261211T100000Z");
    expect(ics.startsWith("BEGIN:VCALENDAR\r\n")).toBe(true);
    expect(ics.endsWith("END:VCALENDAR\r\n")).toBe(true);
  });
});
