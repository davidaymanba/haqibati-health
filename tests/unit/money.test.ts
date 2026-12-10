import { describe, expect, it } from "vitest";

import { formatSar, percentOff, halalasToDecimal, sarToHalalas } from "@/lib/money";

describe("sarToHalalas", () => {
  it("converts exactly, without float drift", () => {
    expect(sarToHalalas(0)).toBe(0);
    expect(sarToHalalas(29)).toBe(2900);
    expect(sarToHalalas("874")).toBe(87400);
    expect(sarToHalalas("0.1")).toBe(10);
    expect(sarToHalalas("19.99")).toBe(1999);
    expect(sarToHalalas(0.29)).toBe(29); // 0.29 * 100 = 28.999999999999996 in floats
    expect(sarToHalalas("1.005".slice(0, 4))).toBe(100);
  });

  it("rejects invalid input", () => {
    for (const bad of ["", "-1", "1.234", "abc", "1,5", "NaN"]) {
      expect(() => sarToHalalas(bad)).toThrow();
    }
    expect(() => sarToHalalas(-5)).toThrow();
  });
});

describe("formatSar", () => {
  it("uses Arabic-Indic digits in Arabic and drops .00 for whole riyals", () => {
    const ar = formatSar(29900, "ar");
    expect(ar).toContain("٢٩٩");
    expect(ar).not.toMatch(/[0-9]/);
    expect(formatSar(29900, "en")).toMatch(/299/);
    expect(formatSar(29900, "en")).not.toContain(".00");
  });

  it("shows halalas when present", () => {
    expect(formatSar(1999, "en")).toMatch(/19\.99/);
  });

  it("rejects non-integer money", () => {
    expect(() => formatSar(10.5, "en")).toThrow();
    expect(() => formatSar(-1, "en")).toThrow();
  });
});

describe("percentOff", () => {
  it("rounds down so savings are never overstated", () => {
    expect(percentOff(30000, 20000)).toBe(33);
    expect(percentOff(10000, 10000)).toBe(0);
    expect(percentOff(10000, 12000)).toBe(0);
    expect(percentOff(0, 0)).toBe(0);
  });
});

describe("halalasToDecimal", () => {
  it("formats whole and fractional riyals with two decimals", () => {
    expect(halalasToDecimal(29900)).toBe("299.00");
    expect(halalasToDecimal(29950)).toBe("299.50");
    expect(halalasToDecimal(5)).toBe("0.05");
    expect(halalasToDecimal(0)).toBe("0.00");
  });
  it("round-trips with sarToHalalas", () => {
    for (const h of [1, 99, 100, 12345, 99999999])
      expect(sarToHalalas(halalasToDecimal(h))).toBe(h);
  });
  it("rejects invalid values", () => {
    expect(() => halalasToDecimal(-1)).toThrow();
    expect(() => halalasToDecimal(1.5)).toThrow();
  });
});
