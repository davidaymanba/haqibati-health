import { describe, expect, it } from "vitest";

import { HEARTBEAT_MS } from "@/lib/motion/constants";
import { dirX } from "@/lib/motion/direction";
import { countPoints, ecgPath, flatPath, POINTS_PER_BEAT } from "@/lib/motion/ecg";
import { beatIndex, nextBeatDelay } from "@/lib/motion/heartbeat";

describe("heartbeat rhythm", () => {
  it("is 75 bpm", () => {
    expect(HEARTBEAT_MS).toBe(800);
  });

  it("counts beats and time to the next one", () => {
    expect(beatIndex(0)).toBe(0);
    expect(beatIndex(799)).toBe(0);
    expect(beatIndex(800)).toBe(1);
    expect(nextBeatDelay(0)).toBe(0);
    expect(nextBeatDelay(300)).toBe(500);
    expect(nextBeatDelay(1700, 100)).toBe(0);
    expect(nextBeatDelay(-100)).toBe(100);
  });
});

describe("dirX", () => {
  it("mirrors horizontal motion in RTL", () => {
    expect(dirX("ltr", 40)).toBe(40);
    expect(dirX("rtl", 40)).toBe(-40);
    expect(dirX("rtl", -10)).toBe(10);
  });
});

describe("ECG geometry", () => {
  it("is deterministic", () => {
    expect(ecgPath({ beats: 3 })).toBe(ecgPath({ beats: 3 }));
  });

  it("flat and beating strips have the same number of points (clean morphs)", () => {
    for (const beats of [1, 2, 6]) {
      const live = ecgPath({ beats });
      const flat = flatPath({ beats });
      expect(countPoints(live)).toBe(countPoints(flat));
      expect(countPoints(live)).toBe(beats * (POINTS_PER_BEAT - 1) + 1);
    }
  });

  it("a flatline stays on the baseline; a beat spikes above and below it", () => {
    const ys = (d: string) => [...d.matchAll(/[ML][\d.]+ ([\d.]+)/g)].map((m) => Number(m[1]));
    expect(new Set(ys(flatPath({ height: 100 })))).toEqual(new Set([50]));
    const beat = ys(ecgPath({ height: 100, amplitude: 0.8 }));
    expect(Math.min(...beat)).toBe(10); // R peak: 50 - 40
    expect(Math.max(...beat)).toBeGreaterThan(50); // S dip
  });

  it("spans the full width", () => {
    const d = ecgPath({ beats: 4, beatWidth: 100 });
    expect(d.startsWith("M0 ")).toBe(true);
    expect(d).toMatch(/L400 50$/);
  });

  it("can mix flat and alive beats (revival sequence)", () => {
    const d = ecgPath({ beats: 2, alive: (i) => i === 1 });
    const firstHalf = d
      .split(" L")
      .slice(0, POINTS_PER_BEAT - 1)
      .join(" L");
    expect(firstHalf).not.toMatch(/ 10(\D|$)/);
    expect(d).toMatch(/ 10(\D|$)/);
  });
});
