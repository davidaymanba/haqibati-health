import { describe, expect, it } from "vitest";

import { shapeArabic } from "@/lib/seo/arabic-shape";
import { bidiRuns, visualRtl, wrapWords } from "@/lib/seo/og-text";

const cp = (s: string) => Array.from(s, (c) => (c.codePointAt(0) as number).toString(16));

describe("wrapWords", () => {
  it("keeps short text on one line", () => {
    expect(wrapWords("حقيبة الإنعاش", 26)).toEqual(["حقيبة الإنعاش"]);
  });
  it("wraps greedily at word boundaries", () => {
    expect(wrapWords("one two three four five", 9)).toEqual(["one two", "three", "four five"]);
  });
  it("puts an overlong word on its own line", () => {
    expect(wrapWords("a supercalifragilistic b", 5)).toEqual(["a", "supercalifragilistic", "b"]);
  });
  it("truncates past maxLines with an ellipsis", () => {
    expect(wrapWords("a b c d e f", 1, 2)).toEqual(["a", "b…"]);
  });
  it("drops bidi control marks and extra whitespace", () => {
    expect(wrapWords("  a ‏  b  ", 10)).toEqual(["a b"]);
  });
});

describe("shapeArabic", () => {
  it("picks initial, medial and final forms", () => {
    // صحيح → ص initial, ح medial, ي medial, ح final
    expect(cp(shapeArabic("صحيح"))).toEqual(["febb", "fea4", "fef4", "fea2"]);
  });
  it("uses isolated/final forms around right-joining letters", () => {
    // دار → د isolated, ا isolated (د does not join forward), ر isolated
    expect(cp(shapeArabic("دار"))).toEqual(["fea9", "fe8d", "fead"]);
    // باب → ب initial, ا final, ب isolated
    expect(cp(shapeArabic("باب"))).toEqual(["fe91", "fe8e", "fe8f"]);
  });
  it("ligates lam-alef, isolated and final", () => {
    expect(cp(shapeArabic("لا"))).toEqual(["fefb"]);
    expect(cp(shapeArabic("الإنعاش")).slice(0, 2)).toEqual(["fe8d", "fef9"]);
  });
  it("lets harakat through without breaking the join", () => {
    // بَب → ب initial + fatha + ب final
    expect(cp(shapeArabic("بَب"))).toEqual(["fe91", "64e", "fe90"]);
  });
  it("leaves non-Arabic text alone", () => {
    expect(shapeArabic("BLS 110")).toBe("BLS 110");
  });
});

describe("visualRtl", () => {
  it("reverses clusters and keeps marks with their letter", () => {
    expect(visualRtl("abc")).toBe("cba");
    expect(visualRtl("بَت")).toBe("تبَ");
  });
  it("mirrors brackets", () => {
    expect(visualRtl("(ا)")).toBe("(ا)");
    expect(visualRtl("«ا")).toBe("ا»");
  });
});

describe("bidiRuns", () => {
  it("splits a mixed line into direction runs", () => {
    const runs = bidiRuns("أسئلة BLS تدريبية (SHA) — ملف PDF", "rtl");
    expect(runs.map((r) => r.dir)).toEqual(["rtl", "ltr", "rtl", "ltr", "rtl", "ltr"]);
    expect(runs[3]?.text).toBe("(SHA)");
  });
  it("gives a neutral between equal directions that direction", () => {
    expect(bidiRuns("BLS — ACLS", "rtl").map((r) => r.dir)).toEqual(["ltr"]);
  });
  it("treats numbers in either script as LTR", () => {
    expect(bidiRuns("٢٩٩ ريال", "rtl").map((r) => r.dir)).toEqual(["ltr", "rtl"]);
  });
  it("joins words in a run with no-break spaces", () => {
    expect(bidiRuns("Haqibati Health", "ltr")).toEqual([{ dir: "ltr", text: "Haqibati Health" }]);
  });
});
