import { describe, expect, it } from "vitest";

import { likePattern, parseShopFilters } from "@/lib/catalog/filters";
import { priceView } from "@/lib/catalog/price";
import { formatPhone, parseSettings, whatsappUrl } from "@/lib/settings/schema";

describe("priceView (§10: no fake discounts)", () => {
  it("shows Free, never a crossed-out price, for zero", () => {
    expect(priceView({ regularPrice: 0, salePrice: null }, "ar")).toEqual({ kind: "free" });
    expect(priceView({ regularPrice: 9900, salePrice: 0 }, "en")).toEqual({ kind: "free" });
  });

  it("shows the regular price without a compare-at when there is no sale", () => {
    const v = priceView({ regularPrice: 14500, salePrice: null }, "en");
    expect(v).toMatchObject({ kind: "paid", amount: 14500, compareAt: null });
  });

  it("uses Arabic-Indic digits in Arabic", () => {
    const v = priceView({ regularPrice: 29900, salePrice: null }, "ar");
    expect(v.kind === "paid" && v.formatted).toMatch(/٢٩٩/);
  });

  it("shows a compare-at only for a real, lower sale price", () => {
    const v = priceView({ regularPrice: 20000, salePrice: 15000 }, "en");
    expect(v).toMatchObject({ amount: 15000, compareAt: { amount: 20000, percentOff: 25 } });
    // A "sale" equal to or above the regular price is not a discount.
    expect(priceView({ regularPrice: 20000, salePrice: 20000 }, "en")).toMatchObject({
      compareAt: null,
    });
    expect(priceView({ regularPrice: 20000, salePrice: 25000 }, "en")).toMatchObject({
      amount: 20000,
      compareAt: null,
    });
  });
});

describe("shop filters", () => {
  it("keeps valid values and drops invalid ones", () => {
    expect(
      parseShopFilters({ family: "aha", level: "nope", q: "  bls ", sort: ["price-asc", "x"] }),
    ).toEqual({ family: "aha", level: undefined, q: "bls", sort: "price-asc" });
  });

  it("treats an empty search as none", () => {
    expect(parseShopFilters({ q: "   " }).q).toBeUndefined();
  });

  it("escapes LIKE wildcards", () => {
    expect(likePattern("100%_a\\b")).toBe("%100\\%\\_a\\\\b%");
  });
});

describe("settings", () => {
  it("parses known keys and drops malformed ones individually", () => {
    const { settings, invalid } = parseSettings([
      { key: "contact.phone", value: "+966554889296" },
      { key: "contact.whatsapp", value: "0554889296" },
      { key: "social", value: { instagram: "https://instagram.com/x" } },
      { key: "unknown.key", value: 1 },
    ]);
    expect(settings).toEqual({
      "contact.phone": "+966554889296",
      social: { instagram: "https://instagram.com/x" },
    });
    expect(invalid).toEqual(["contact.whatsapp"]);
  });

  it("formats Saudi mobiles and builds wa.me links", () => {
    expect(formatPhone("+966554889296")).toBe("+966 55 488 9296");
    expect(formatPhone("+201001234567")).toBe("+201001234567");
    expect(whatsappUrl("+966554889296", "مرحبا")).toBe(
      "https://wa.me/966554889296?text=%D9%85%D8%B1%D8%AD%D8%A8%D8%A7",
    );
  });
});
