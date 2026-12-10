import { describe, expect, it } from "vitest";

import {
  acceptPress,
  gaugePosition,
  liveRate,
  scoreRun,
  zoneOf,
  parseShareRate,
} from "@/lib/cpr/rate";

/** n presses every `ms` milliseconds. */
const steady = (n: number, ms: number, start = 0) =>
  Array.from({ length: n }, (_, i) => start + i * ms);

describe("CPR rhythm", () => {
  it("has no rate before two presses", () => {
    expect(liveRate([])).toBeNull();
    expect(liveRate([1000])).toBeNull();
    expect(scoreRun([1000])).toBeNull();
  });

  it("computes the live rate from recent intervals", () => {
    expect(liveRate(steady(10, 500))).toBe(120);
    expect(liveRate(steady(10, 600))).toBe(100);
    // Only the last 5 intervals count: a slow start doesn't drag the live rate.
    const ts = [...steady(5, 1000), ...steady(6, 545, 5000)];
    expect(liveRate(ts)).toBe(110);
  });

  it("classifies zones at the boundaries", () => {
    expect(zoneOf(99)).toBe("slow");
    expect(zoneOf(100)).toBe("good");
    expect(zoneOf(120)).toBe("good");
    expect(zoneOf(121)).toBe("fast");
  });

  it("grades a steady 110/min run as excellent", () => {
    expect(scoreRun(steady(30, 545))).toEqual({
      rate: 110,
      zone: "good",
      consistency: 100,
      grade: "excellent",
    });
  });

  it("grades an in-range average with an uneven rhythm as unsteady", () => {
    // Alternating 400 ms / 700 ms: averages 109/min but no interval is in range.
    const ts = [0];
    for (let i = 1; i < 30; i++) ts.push(ts[i - 1]! + (i % 2 ? 400 : 700));
    expect(scoreRun(ts)).toMatchObject({ zone: "good", consistency: 0, grade: "unsteady" });
  });

  it("grades slow and fast runs", () => {
    expect(scoreRun(steady(30, 750))?.grade).toBe("slow"); // 80/min
    expect(scoreRun(steady(30, 400))?.grade).toBe("fast"); // 150/min
  });

  it("ignores bounces and restarts after a long pause", () => {
    expect(acceptPress([], 0)).toEqual({ accept: true, restart: false });
    expect(acceptPress([1000], 1100)).toEqual({ accept: false, restart: false });
    expect(acceptPress([1000], 1500)).toEqual({ accept: true, restart: false });
    expect(acceptPress([1000], 3500)).toEqual({ accept: true, restart: true });
  });

  it("clamps the gauge", () => {
    expect(gaugePosition(110)).toBe(0.5);
    expect(gaugePosition(20)).toBe(0);
    expect(gaugePosition(400)).toBe(1);
  });
});

describe("parseShareRate", () => {
  it("accepts rates the test can produce", () => {
    expect(parseShareRate("110")).toBe(110);
    expect(parseShareRate("30")).toBe(30);
    expect(parseShareRate("300")).toBe(300);
  });
  it("rejects out-of-range or malformed segments", () => {
    for (const s of ["29", "301", "0", "-5", "110.5", "abc", "", "1100", "١١٠", "1e2"]) {
      expect(parseShareRate(s)).toBeNull();
    }
  });
});
