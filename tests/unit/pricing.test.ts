import { describe, expect, it } from "vitest";

import {
  allocate,
  type CouponRule,
  couponDiscount,
  normalizeCouponCode,
  priceCart,
  unitPriceOf,
} from "@/lib/commerce/pricing";

const now = new Date("2026-12-11T12:00:00Z");

function coupon(overrides: Partial<CouponRule> = {}): CouponRule {
  return {
    id: "c1",
    code: "SAVE10",
    type: "percent",
    value: 10,
    minTotal: null,
    maxUses: null,
    usedCount: 0,
    startsAt: null,
    endsAt: null,
    productScope: null,
    isActive: true,
    ...overrides,
  };
}

const kit = { productId: "kit", unitPrice: 14500, qty: 1 };
const video = { productId: "video", unitPrice: 4900, qty: 1 };

describe("unitPriceOf", () => {
  it("uses the sale price only when it is genuinely lower", () => {
    expect(unitPriceOf({ regularPrice: 14500, salePrice: null })).toBe(14500);
    expect(unitPriceOf({ regularPrice: 14500, salePrice: 9900 })).toBe(9900);
    expect(unitPriceOf({ regularPrice: 14500, salePrice: 20000 })).toBe(14500);
    expect(unitPriceOf({ regularPrice: 0, salePrice: null })).toBe(0);
  });
});

describe("priceCart", () => {
  it("sums lines without a coupon", () => {
    const t = priceCart([kit, video], null, now);
    expect(t).toMatchObject({ subtotal: 19400, discount: 0, total: 19400, couponError: null });
    expect(t.lineDiscounts).toEqual([0, 0]);
  });

  it("an empty cart is zero", () => {
    expect(priceCart([], null, now)).toMatchObject({ subtotal: 0, total: 0 });
  });

  it("rejects invalid quantities and prices", () => {
    expect(() => priceCart([{ ...kit, qty: 0 }], null, now)).toThrow();
    expect(() => priceCart([{ ...kit, unitPrice: -1 }], null, now)).toThrow();
    expect(() => priceCart([{ ...kit, unitPrice: 1.5 }], null, now)).toThrow();
  });

  it("applies a percentage coupon to the whole cart", () => {
    const t = priceCart([kit, video], coupon(), now);
    expect(t).toMatchObject({ subtotal: 19400, discount: 1940, total: 17460 });
    expect(t.coupon).toEqual({ id: "c1", code: "SAVE10" });
    expect(t.lineDiscounts.reduce((a, b) => a + b, 0)).toBe(1940);
  });

  it("rounds percentages half up to the halala", () => {
    // 15% of 333 = 49.95 → 50
    expect(couponDiscount({ type: "percent", value: 15 }, 333)).toBe(50);
    // 10% of 333 = 33.3 → 33
    expect(couponDiscount({ type: "percent", value: 10 }, 333)).toBe(33);
  });

  it("never discounts below zero", () => {
    expect(priceCart([video], coupon({ type: "fixed", value: 100000 }), now).total).toBe(0);
    expect(priceCart([video], coupon({ value: 250 }), now).total).toBe(0);
  });

  it("limits a scoped coupon to its products", () => {
    const t = priceCart([kit, video], coupon({ productScope: ["video"], value: 50 }), now);
    expect(t.discount).toBe(2450);
    expect(t.lineDiscounts).toEqual([0, 2450]);
  });

  it("reports why a coupon does not apply, and charges full price", () => {
    const cases: [Partial<CouponRule>, string][] = [
      [{ isActive: false }, "inactive"],
      [{ startsAt: new Date("2026-12-12T00:00:00Z") }, "notStarted"],
      [{ endsAt: now }, "expired"],
      [{ maxUses: 5, usedCount: 5 }, "exhausted"],
      [{ minTotal: 20000 }, "minTotal"],
      [{ productScope: ["other"] }, "notApplicable"],
    ];
    for (const [overrides, error] of cases) {
      const t = priceCart([kit, video], coupon(overrides), now);
      expect(t.couponError).toBe(error);
      expect(t.total).toBe(19400);
      expect(t.coupon).toBeNull();
    }
  });

  it("accepts a coupon exactly at its minimum total", () => {
    expect(priceCart([kit, video], coupon({ minTotal: 19400 }), now).couponError).toBeNull();
  });
});

describe("allocate", () => {
  it("splits exactly, by largest remainder", () => {
    expect(allocate(100, [300, 300, 300])).toEqual([34, 33, 33]);
    expect(allocate(0, [500, 500])).toEqual([0, 0]);
    expect(allocate(1000, [1000, 0])).toEqual([1000, 0]);
  });

  it("always sums to the discount and never exceeds a line", () => {
    for (let i = 0; i < 200; i++) {
      const amounts = Array.from(
        { length: 1 + (i % 5) },
        (_, k) => ((i * 7919 + k * 104729) % 90000) + 1,
      );
      const sum = amounts.reduce((a, b) => a + b, 0);
      const discount = (i * 31337) % (sum + 1);
      const parts = allocate(discount, amounts);
      expect(parts.reduce((a, b) => a + b, 0)).toBe(discount);
      parts.forEach((p, k) => expect(p).toBeLessThanOrEqual(amounts[k]!));
    }
  });

  it("refuses a discount larger than the amounts", () => {
    expect(() => allocate(11, [5, 5])).toThrow();
  });
});

describe("normalizeCouponCode", () => {
  it("trims and upper-cases", () => {
    expect(normalizeCouponCode("  save10 ")).toBe("SAVE10");
  });
});
