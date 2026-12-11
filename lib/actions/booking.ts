"use server";

import { and, eq } from "drizzle-orm";
import { headers } from "next/headers";

import { db } from "@/db";
import { products } from "@/db/schema";
import { getSession } from "@/lib/auth/guards";
import { holdSlot, releaseHold } from "@/lib/booking/hold";
import { placeOrder, resolveBuyer } from "@/lib/commerce/checkout";
import { unitPriceOf } from "@/lib/commerce/pricing";
import { clientIp, rateLimit } from "@/lib/rate-limit";
import { bookingRequestSchema, normalizePhone } from "@/lib/validation/commerce";
import { localeSchema } from "@/lib/validation/site";

import type { CheckoutActionResult } from "./checkout";

const HOUR = 60 * 60 * 1000;

export type BookingActionResult = CheckoutActionResult | { ok: false; error: "unavailable" };

/**
 * Consultation booking (§7.5): hold the slot for 15 minutes under a new booking id, create the
 * order + pending booking, then pay. The webhook books the slot and confirms the booking.
 */
export async function bookConsultation(
  locale: string,
  input: unknown,
): Promise<BookingActionResult> {
  const lang = localeSchema.safeParse(locale);
  const parsed = bookingRequestSchema.safeParse(input);
  if (!lang.success || !parsed.success) return { ok: false, error: "invalid" };
  const data = parsed.data;
  if (data.website) return { ok: false, error: "invalid" };

  const ip = clientIp(await headers());
  if (!(await rateLimit(`booking:${ip}`, { limit: 10, windowMs: HOUR })).ok) {
    return { ok: false, error: "rateLimited" };
  }

  try {
    const buyer = await resolveBuyer(data.email, await getSession());
    if (!buyer.ok) return buyer;
    const [product] = await db
      .select()
      .from(products)
      .where(and(eq(products.type, "consultation"), eq(products.status, "published")))
      .limit(1);
    if (!product) return { ok: false, error: "unavailable" };

    const bookingId = crypto.randomUUID();
    const hold = await holdSlot(new Date(data.startsAt), bookingId);
    if (!hold.ok) return { ok: false, error: "unavailable" };

    const result = await placeOrder({
      locale: lang.data,
      name: data.name,
      email: buyer.email,
      phone: normalizePhone(data.phone),
      userId: buyer.userId,
      couponCode: data.coupon || null,
      lines: [
        {
          productId: product.id,
          slug: product.slug,
          type: product.type,
          titleAr: product.titleAr,
          titleEn: product.titleEn,
          unitPrice: unitPriceOf(product),
        },
      ],
      booking: { id: bookingId, slotId: hold.slotId, topic: data.topic, notes: data.notes || null },
    });
    if (!result.ok) await releaseHold(hold.slotId, bookingId);
    return result;
  } catch (error) {
    console.error("[booking] failed", error);
    return { ok: false, error: "generic" };
  }
}
