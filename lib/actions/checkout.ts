"use server";

import { headers } from "next/headers";

import { getSession } from "@/lib/auth/guards";
import { cartLines, findCart } from "@/lib/commerce/cart";
import { type CheckoutResult, placeOrder, resolveBuyer } from "@/lib/commerce/checkout";
import { findCoupon } from "@/lib/commerce/orders";
import { type CouponError, priceCart } from "@/lib/commerce/pricing";
import { formatSar } from "@/lib/money";
import { checkoutSchema, couponField, normalizePhone } from "@/lib/validation/commerce";
import { localeSchema } from "@/lib/validation/site";
import { clientIp, rateLimit } from "@/lib/rate-limit";

const HOUR = 60 * 60 * 1000;

export type CheckoutActionResult =
  CheckoutResult | { ok: false; error: "invalid" | "rateLimited" | "generic" };

/** One-page checkout for the cart (§7.1). Prices are read from the database, never the client. */
export async function checkoutCart(locale: string, input: unknown): Promise<CheckoutActionResult> {
  const lang = localeSchema.safeParse(locale);
  const parsed = checkoutSchema.safeParse(input);
  if (!lang.success || !parsed.success) return { ok: false, error: "invalid" };
  const data = parsed.data;
  if (data.website) return { ok: false, error: "invalid" }; // honeypot

  const ip = clientIp(await headers());
  if (!(await rateLimit(`checkout:${ip}`, { limit: 10, windowMs: HOUR })).ok) {
    return { ok: false, error: "rateLimited" };
  }
  try {
    const buyer = await resolveBuyer(data.email, await getSession());
    if (!buyer.ok) return buyer;
    const cart = await findCart();
    const lines = cart ? await cartLines(cart.id) : [];
    if (lines.length === 0) return { ok: false, error: "empty" };
    return await placeOrder({
      locale: lang.data,
      name: data.name,
      email: buyer.email,
      phone: normalizePhone(data.phone),
      userId: buyer.userId,
      lines,
      couponCode: data.coupon || null,
    });
  } catch (error) {
    console.error("[checkout] failed", error);
    return { ok: false, error: "generic" };
  }
}

export type CouponPreview =
  | { ok: true; discount: string; total: string }
  | { ok: false; error: "invalid" | "invalidCoupon" | "empty" | CouponError };

/** Shows what a coupon would do to the current cart. The order re-checks it on submit. */
export async function previewCoupon(locale: string, code: unknown): Promise<CouponPreview> {
  const lang = localeSchema.safeParse(locale);
  const parsed = couponField.safeParse(code);
  if (!lang.success || !parsed.success || !parsed.data) return { ok: false, error: "invalid" };
  const ip = clientIp(await headers());
  if (!(await rateLimit(`coupon:${ip}`, { limit: 20, windowMs: HOUR })).ok) {
    return { ok: false, error: "invalid" };
  }
  const cart = await findCart();
  const lines = cart ? await cartLines(cart.id) : [];
  if (lines.length === 0) return { ok: false, error: "empty" };
  const coupon = await findCoupon(parsed.data);
  if (!coupon) return { ok: false, error: "invalidCoupon" };
  const totals = priceCart(lines, coupon);
  if (totals.couponError) return { ok: false, error: totals.couponError };
  return {
    ok: true,
    discount: formatSar(totals.discount, lang.data),
    total: formatSar(totals.total, lang.data),
  };
}
