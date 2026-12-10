import { describe, expect, it } from "vitest";

import { localized, pick } from "@/lib/i18n/pick";

const row = { titleAr: "حقيبة BLS", titleEn: "BLS kit", shortDescAr: "وصف", shortDescEn: "  " };

describe("pick (bilingual fields)", () => {
  it("returns Arabic for ar", () => {
    expect(pick(row, "title", "ar")).toEqual({ value: "حقيبة BLS", missing: false });
  });

  it("returns English for en when present", () => {
    expect(pick(row, "title", "en")).toEqual({ value: "BLS kit", missing: false });
  });

  it("falls back to Arabic and flags a missing translation", () => {
    expect(pick(row, "shortDesc", "en")).toEqual({ value: "وصف", missing: true });
    expect(pick({ titleAr: "x", titleEn: null }, "title", "en")).toEqual({
      value: "x",
      missing: true,
    });
  });

  it("localized() returns just the value", () => {
    expect(localized(row, "title", "en")).toBe("BLS kit");
  });
});
