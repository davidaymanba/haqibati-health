import { describe, expect, it } from "vitest";

import { conversionRate, dailySeries, ecgPath, pulse, sum } from "@/lib/admin/metrics";
import { csvCell, toCsv } from "@/lib/admin/csv";
import { diffOf, redact } from "@/lib/admin/audit";
import { likeTerm } from "@/lib/admin/pagination";

describe("dailySeries", () => {
  it("zero-fills missing days and ends on endDay", () => {
    const s = dailySeries([{ day: "2026-12-10", total: 500 }], "2026-12-11", 3);
    expect(s).toEqual([
      { day: "2026-12-09", total: 0 },
      { day: "2026-12-10", total: 500 },
      { day: "2026-12-11", total: 0 },
    ]);
  });

  it("crosses month and year boundaries", () => {
    const s = dailySeries([], "2027-01-01", 2);
    expect(s.map((d) => d.day)).toEqual(["2026-12-31", "2027-01-01"]);
    expect(sum(s)).toBe(0);
  });
});

describe("pulse", () => {
  it("is healthy when revenue holds or grows, or there is no history", () => {
    expect(pulse(100, 100).status).toBe("healthy");
    expect(pulse(95, 100).status).toBe("healthy");
    expect(pulse(50, 0)).toEqual({ change: null, status: "healthy" });
  });
  it("turns amber past a 10% drop and red past 30%", () => {
    expect(pulse(85, 100).status).toBe("weak");
    expect(pulse(69, 100).status).toBe("critical");
    expect(pulse(85, 100).change).toBeCloseTo(-0.15);
  });
});

describe("ecgPath", () => {
  it("stays flat for days without sales and spikes on the busiest day", () => {
    const flat = ecgPath([0, 0], 100, 50);
    expect(flat).toBe("M0 36 L50 36 L100 36");
    const d = ecgPath([0, 10], 100, 50);
    // R-peak of the busiest day reaches base - amp = 36 - 33 = 3.
    expect(d).toContain("L75 3");
  });
  it("is empty without data", () => {
    expect(ecgPath([], 100, 50)).toBe("");
  });
});

describe("conversionRate", () => {
  it("handles no free buyers", () => {
    expect(conversionRate(0, 0)).toBeNull();
    expect(conversionRate(4, 1)).toBe(0.25);
  });
});

describe("csv", () => {
  it("neutralises formula injection and quotes when needed", () => {
    expect(csvCell("=HYPERLINK(1)")).toBe("'=HYPERLINK(1)");
    expect(csvCell("+966")).toBe("'+966");
    expect(csvCell("-1")).toBe("'-1");
    expect(csvCell("@x")).toBe("'@x");
    expect(csvCell('قال "مرحبا", ثم')).toBe('"قال ""مرحبا"", ثم"');
    expect(csvCell(-1)).toBe("-1"); // numbers are data, not formulas
    expect(csvCell(null)).toBe("");
  });
  it("starts with a BOM and uses CRLF", () => {
    expect(toCsv(["a"], [["b"]])).toBe("﻿a\r\nb\r\n");
  });
});

describe("audit helpers", () => {
  it("diffs only changed fields", () => {
    expect(diffOf({ a: 1, b: "x" }, { a: 1, b: "y" })).toEqual({ b: ["x", "y"] });
    expect(diffOf(null, { a: 1 })).toEqual({ a: [null, 1] });
  });
  it("redacts secrets at any depth", () => {
    expect(redact({ password: "p", nested: { tokenHash: "t", ok: 1 } })).toEqual({
      password: "[redacted]",
      nested: { tokenHash: "[redacted]", ok: 1 },
    });
  });
});

describe("likeTerm", () => {
  it("escapes LIKE wildcards", () => {
    expect(likeTerm("50%_off")).toBe("%50\\%\\_off%");
  });
});
