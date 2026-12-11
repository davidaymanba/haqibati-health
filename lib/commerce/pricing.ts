import { assertHalalas } from "@/lib/money";

/**
 * Cart pricing (§7.1). Pure integer math in halalas. Prices always come from the database at
 * the moment of pricing, never from the client.
 */

export type PricedLine = {
  productId: string;
  /** Unit price in halalas (sale price when genuinely on sale, else regular). */
  unitPrice: number;
  qty: number;
};

export type CouponRule = {
  id: string;
  code: string;
  type: "percent" | "fixed";
  /** percent: 1–100. fixed: halalas. */
  value: number;
  minTotal: number | null;
  maxUses: number | null;
  usedCount: number;
  startsAt: Date | null;
  endsAt: Date | null;
  productScope: string[] | null;
  isActive: boolean;
};

export const COUPON_ERRORS = [
  "inactive",
  "notStarted",
  "expired",
  "exhausted",
  "minTotal",
  "notApplicable",
] as const;
export type CouponError = (typeof COUPON_ERRORS)[number];

export type CartTotals = {
  subtotal: number;
  discount: number;
  total: number;
  /** Per-line discount, same order as the input lines; sums to `discount`. */
  lineDiscounts: number[];
  coupon: { id: string; code: string } | null;
  couponError: CouponError | null;
};

/** The price a product sells for right now (mirrors priceView: sale only when lower). */
export function unitPriceOf(row: { regularPrice: number; salePrice: number | null }): number {
  return row.salePrice !== null && row.salePrice < row.regularPrice
    ? row.salePrice
    : row.regularPrice;
}

export function lineTotal(line: PricedLine): number {
  assertHalalas(line.unitPrice);
  if (!Number.isInteger(line.qty) || line.qty < 1) throw new Error(`Invalid qty: ${line.qty}`);
  return line.unitPrice * line.qty;
}

/** Why a coupon cannot apply, or null when it can. `eligible` is the in-scope subtotal. */
export function couponProblem(
  coupon: CouponRule,
  subtotal: number,
  eligible: number,
  now: Date,
): CouponError | null {
  if (!coupon.isActive) return "inactive";
  if (coupon.startsAt && coupon.startsAt > now) return "notStarted";
  if (coupon.endsAt && coupon.endsAt <= now) return "expired";
  if (coupon.maxUses !== null && coupon.usedCount >= coupon.maxUses) return "exhausted";
  if (coupon.minTotal !== null && subtotal < coupon.minTotal) return "minTotal";
  if (eligible === 0) return "notApplicable";
  return null;
}

/**
 * Discount in halalas on the eligible amount. Percentages round half up to the nearest halala;
 * the discount never exceeds the eligible amount, so totals never go below zero.
 */
export function couponDiscount(coupon: Pick<CouponRule, "type" | "value">, eligible: number) {
  assertHalalas(eligible);
  if (coupon.type === "percent") {
    const pct = Math.min(Math.max(Math.trunc(coupon.value), 0), 100);
    return Math.min(Math.floor((eligible * pct + 50) / 100), eligible);
  }
  return Math.min(Math.max(Math.trunc(coupon.value), 0), eligible);
}

/**
 * Splits `discount` across `amounts` in proportion, largest remainder first, so each part is a
 * whole halala, no part exceeds its amount, and the parts sum exactly to `discount`.
 */
export function allocate(discount: number, amounts: number[]): number[] {
  const base = amounts.reduce((a, b) => a + b, 0);
  if (discount === 0 || base === 0) return amounts.map(() => 0);
  if (discount > base) throw new Error("Discount exceeds the amounts it is spread over");
  const exact = amounts.map((a) => (a * discount) / base);
  const parts = exact.map(Math.floor);
  let left = discount - parts.reduce((a, b) => a + b, 0);
  const order = exact
    .map((x, i) => ({ i, rem: x - Math.floor(x) }))
    .sort((a, b) => b.rem - a.rem || a.i - b.i);
  for (const { i } of order) {
    if (left === 0) break;
    if (parts[i]! < amounts[i]!) {
      parts[i]! += 1;
      left -= 1;
    }
  }
  return parts;
}

export function priceCart(
  lines: PricedLine[],
  coupon: CouponRule | null,
  now: Date = new Date(),
): CartTotals {
  const totals = lines.map(lineTotal);
  const subtotal = totals.reduce((a, b) => a + b, 0);
  const none = {
    subtotal,
    discount: 0,
    total: subtotal,
    lineDiscounts: lines.map(() => 0),
    coupon: null,
  };
  if (!coupon) return { ...none, couponError: null };

  const inScope = lines.map(
    (l) => coupon.productScope === null || coupon.productScope.includes(l.productId),
  );
  const eligibleAmounts = totals.map((t, i) => (inScope[i] ? t : 0));
  const eligible = eligibleAmounts.reduce((a, b) => a + b, 0);
  const problem = couponProblem(coupon, subtotal, eligible, now);
  if (problem) return { ...none, couponError: problem };

  const discount = couponDiscount(coupon, eligible);
  return {
    subtotal,
    discount,
    total: subtotal - discount,
    lineDiscounts: allocate(discount, eligibleAmounts),
    coupon: { id: coupon.id, code: coupon.code },
    couponError: null,
  };
}

/** Coupon codes are matched case-insensitively and without surrounding spaces. */
export function normalizeCouponCode(code: string): string {
  return code.trim().toUpperCase();
}
