import "server-only";

import { eq } from "drizzle-orm";
import { after } from "next/server";

import { db } from "@/db";
import { orderItems, orders, payments, user } from "@/db/schema";
import { deliverOutbox } from "@/lib/email/outbox";
import { localized } from "@/lib/i18n/pick";
import { checkoutUrl, createIntention, splitName } from "@/lib/paymob/client";
import { paymobConfig, PaymentsNotConfiguredError } from "@/lib/paymob/config";
import { absoluteUrl } from "@/lib/seo/urls";
import { normalizePhone } from "@/lib/validation/commerce";

import { type CreateOrderInput, createOrder, type CreatedOrder } from "./orders";
import type { CouponError } from "./pricing";

/**
 * Shared checkout flow for the cart and the consultation booking: who is buying, create the
 * order, then either deliver now (free) or start a Paymob payment.
 */

export type CheckoutError =
  | CouponError
  | "invalidCoupon"
  | "empty"
  | "signInRequired"
  | "paymentsUnavailable"
  | "paymentStart";

export type CheckoutResult =
  { ok: true; redirect: string; external: boolean } | { ok: false; error: CheckoutError };

/**
 * Who the order belongs to (§7.1, owner decision 2026-12-11): a signed-in customer buys as
 * themselves; a guest with a new email buys as a guest (account created on payment); a guest
 * using the email of an existing account must sign in first.
 */
export async function resolveBuyer(
  email: string,
  session: { user: { id: string; email: string } } | null,
) {
  if (session) {
    return { ok: true as const, userId: session.user.id, email: session.user.email.toLowerCase() };
  }
  const normalized = email.toLowerCase();
  const [existing] = await db
    .select({ id: user.id })
    .from(user)
    .where(eq(user.email, normalized))
    .limit(1);
  if (existing) return { ok: false as const, error: "signInRequired" as const };
  return { ok: true as const, userId: null, email: normalized };
}

/** Result page for an order (unguessable id in the URL; the page shows only the order's own state). */
export function resultPath(orderId: string) {
  return `/checkout/success?ref=${orderId}`;
}

async function startPayment(order: CreatedOrder, input: CreateOrderInput): Promise<CheckoutResult> {
  let config;
  try {
    config = paymobConfig();
  } catch (error) {
    if (error instanceof PaymentsNotConfiguredError) {
      console.error("[checkout]", error.message);
      await db.update(orders).set({ status: "cancelled" }).where(eq(orders.id, order.id));
      return { ok: false, error: "paymentsUnavailable" };
    }
    throw error;
  }

  const items = await db
    .select({
      titleAr: orderItems.titleSnapshotAr,
      titleEn: orderItems.titleSnapshotEn,
      amount: orderItems.priceSnapshot,
    })
    .from(orderItems)
    .where(eq(orderItems.orderId, order.id));
  const phone = input.phone ? normalizePhone(input.phone) : null;
  try {
    const intention = await createIntention(config, {
      amount: order.total,
      reference: order.id,
      // Paymob rejects zero-amount items; a fully discounted line is folded into the others.
      items: items
        .filter((i) => i.amount > 0)
        .map((i) => ({ name: localized(i, "title", input.locale), amount: i.amount })),
      billing: { ...splitName(input.name), email: input.email, phone: phone ?? "NA" },
      notificationUrl: absoluteUrl("/api/paymob/webhook"),
      redirectionUrl: absoluteUrl(`/api/paymob/return?ref=${order.id}&lang=${input.locale}`),
    });
    await db.insert(payments).values({
      orderId: order.id,
      provider: "paymob",
      providerRef: intention.id,
      amount: order.total,
      status: "pending",
      isTest: config.mode === "test",
    });
    if (intention.intention_order_id) {
      await db
        .update(orders)
        .set({ paymobOrderId: intention.intention_order_id })
        .where(eq(orders.id, order.id));
    }
    return { ok: true, redirect: checkoutUrl(config, intention.client_secret), external: true };
  } catch (error) {
    console.error("[checkout] could not start the Paymob payment", error);
    await db.update(orders).set({ status: "cancelled" }).where(eq(orders.id, order.id));
    return { ok: false, error: "paymentStart" };
  }
}

/** Creates the order and returns where to send the customer next. */
export async function placeOrder(input: CreateOrderInput): Promise<CheckoutResult> {
  const created = await createOrder(input);
  if (!created.ok) return created;
  const { order } = created;
  if (order.total === 0) {
    // Fulfilled inside createOrder; the emails go out after the response (cron retries).
    after(() => deliverOutbox({ ids: order.outboxIds }));
    return { ok: true, redirect: resultPath(order.id), external: false };
  }
  return startPayment(order, input);
}
