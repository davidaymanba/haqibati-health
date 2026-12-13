import "server-only";

import { and, eq, inArray, sql } from "drizzle-orm";

import { db } from "@/db";
import {
  bookings,
  carts,
  cartItems,
  consultationSlots,
  coupons,
  downloadGrants,
  leads,
  orderItems,
  orderNumbers,
  orders,
  productFiles,
  products,
  user,
} from "@/db/schema";
import { affectedRows, type Executor, insertId, isDuplicateKey, type Tx } from "@/db/tx";
import type { Locale } from "@/i18n/routing";
import { confirmSlot } from "@/lib/booking/hold";
import { buildIcs } from "@/lib/booking/ics";
import { BRAND } from "@/lib/brand";
import { enqueueEmail } from "@/lib/email/outbox";
import {
  adminBookingEmail,
  adminNewOrderEmail,
  bookingConfirmedEmail,
  orderConfirmationEmail,
} from "@/lib/email/templates";
import { env } from "@/lib/env";
import { localized } from "@/lib/i18n/pick";

import { type CouponError, type CouponRule, normalizeCouponCode, priceCart } from "./pricing";

/**
 * Orders (§7.1): creation with price snapshots, and fulfilment. Fulfilment runs exactly once
 * per order — from the verified Paymob webhook, or immediately for a free order — guarded by a
 * compare-and-set on `orders.status`. It creates the customer account if needed, grants
 * downloads, confirms the booking and queues the emails, all in one transaction.
 */

export type OrderLineInput = {
  productId: string;
  slug: string;
  type: (typeof products.$inferSelect)["type"];
  titleAr: string;
  titleEn: string | null;
  unitPrice: number;
};

export type CreateOrderInput = {
  locale: Locale;
  name: string;
  email: string;
  phone: string | null;
  userId: string | null;
  lines: OrderLineInput[];
  couponCode?: string | null;
  booking?: { id: string; slotId: string; topic: string; notes: string | null };
};

export type CreatedOrder = { id: string; number: string; total: number; outboxIds: string[] };

export type CreateOrderResult =
  { ok: true; order: CreatedOrder } | { ok: false; error: CouponError | "invalidCoupon" | "empty" };

/** Types whose deliverable is files in R2. */
const DOWNLOAD_TYPES = new Set(["kit", "file", "free", "service"]);

export async function findCoupon(code: string, ex: Executor = db): Promise<CouponRule | null> {
  const [row] = await ex
    .select()
    .from(coupons)
    .where(eq(coupons.code, normalizeCouponCode(code)))
    .limit(1);
  return row ?? null;
}

export async function nextOrderNumber(tx: Executor): Promise<string> {
  const result = await tx.insert(orderNumbers).values({});
  return `HQ-${insertId(result)}`;
}

export async function createOrder(
  input: CreateOrderInput,
  now = new Date(),
): Promise<CreateOrderResult> {
  if (input.lines.length === 0) return { ok: false, error: "empty" };
  const code = input.couponCode?.trim();
  const coupon = code ? await findCoupon(code) : null;
  if (code && !coupon) return { ok: false, error: "invalidCoupon" };
  const totals = priceCart(
    input.lines.map((l) => ({ productId: l.productId, unitPrice: l.unitPrice, qty: 1 })),
    coupon,
    now,
  );
  if (totals.couponError) return { ok: false, error: totals.couponError };

  const order = await db.transaction(async (tx) => {
    const id = crypto.randomUUID();
    const number = await nextOrderNumber(tx);
    await tx.insert(orders).values({
      id,
      number,
      userId: input.userId,
      email: input.email.toLowerCase(),
      name: input.name,
      phone: input.phone,
      locale: input.locale,
      subtotal: totals.subtotal,
      discount: totals.discount,
      total: totals.total,
      couponId: totals.coupon?.id ?? null,
      status: "pending",
      createdAt: now,
    });
    // priceSnapshot is what was paid for the line, after its share of the discount, so the
    // items always sum to the order total (Paymob requires the same of intention items).
    await tx.insert(orderItems).values(
      input.lines.map((l, i) => ({
        orderId: id,
        productId: l.productId,
        titleSnapshotAr: l.titleAr,
        titleSnapshotEn: l.titleEn,
        priceSnapshot: l.unitPrice - totals.lineDiscounts[i]!,
        qty: 1,
      })),
    );
    if (input.booking) {
      await tx.insert(bookings).values({
        id: input.booking.id,
        slotId: input.booking.slotId,
        orderId: id,
        userId: input.userId,
        topic: input.booking.topic,
        notes: input.booking.notes,
        status: "pending",
      });
    }
    const outboxIds = totals.total === 0 ? (await fulfillOrder(tx, id, { now })).outboxIds : [];
    return { id, number, total: totals.total, outboxIds };
  });
  return { ok: true, order };
}

/** Finds the customer by email, or creates a passwordless customer account (magic-link sign-in). */
async function ensureCustomer(tx: Tx, email: string, name: string) {
  const find = async () =>
    (await tx.select({ id: user.id }).from(user).where(eq(user.email, email)).limit(1))[0];
  const existing = await find();
  if (existing) return { userId: existing.id, created: false };
  const id = crypto.randomUUID();
  try {
    await tx.insert(user).values({ id, name, email, emailVerified: false, role: "customer" });
    return { userId: id, created: true };
  } catch (error) {
    if (!isDuplicateKey(error)) throw error;
    const raced = await find();
    if (!raced) throw error;
    return { userId: raced.id, created: false };
  }
}

/** The newest version of each file of the products (grants always point at the latest). */
export async function latestFiles(tx: Executor, productIds: string[]) {
  if (productIds.length === 0) return [];
  const rows = await tx
    .select({
      id: productFiles.id,
      productId: productFiles.productId,
      filename: productFiles.filename,
      version: productFiles.version,
    })
    .from(productFiles)
    .where(inArray(productFiles.productId, productIds));
  const latest = new Map<string, (typeof rows)[number]>();
  for (const row of rows) {
    const key = `${row.productId}\u0000${row.filename}`;
    const seen = latest.get(key);
    if (!seen || row.version > seen.version) latest.set(key, row);
  }
  return [...latest.values()];
}

export type FulfillResult = { fulfilled: boolean; outboxIds: string[] };

/**
 * Marks the order paid and delivers it. Exactly once: the status compare-and-set makes a second
 * call (duplicate webhook, retry) a no-op. A payment for a cancelled/failed order is honoured.
 */
export async function fulfillOrder(
  tx: Tx,
  orderId: string,
  options: { now?: Date; transactionId?: string } = {},
): Promise<FulfillResult> {
  const now = options.now ?? new Date();
  const won = affectedRows(
    await tx
      .update(orders)
      .set({
        status: "paid",
        paidAt: now,
        ...(options.transactionId ? { paymobTransactionId: options.transactionId } : {}),
      })
      .where(
        and(eq(orders.id, orderId), inArray(orders.status, ["pending", "failed", "cancelled"])),
      ),
  );
  if (won === 0) return { fulfilled: false, outboxIds: [] };

  const [order] = await tx.select().from(orders).where(eq(orders.id, orderId)).limit(1);
  if (!order) throw new Error(`Order ${orderId} vanished during fulfilment`);
  const locale: Locale = order.locale === "en" ? "en" : "ar";

  // 1. Customer account (guest checkout with a new email, §7.1).
  let userId = order.userId;
  let newAccount = false;
  if (!userId) {
    const customer = await ensureCustomer(tx, order.email, order.name);
    userId = customer.userId;
    newAccount = customer.created;
    await tx.update(orders).set({ userId }).where(eq(orders.id, orderId));
    await tx.update(bookings).set({ userId }).where(eq(bookings.orderId, orderId));
  }

  // 2. Coupon usage counts only paid orders.
  if (order.couponId) {
    await tx
      .update(coupons)
      .set({ usedCount: sql`${coupons.usedCount} + 1` })
      .where(eq(coupons.id, order.couponId));
  }

  // 3. Download grants.
  const items = await tx
    .select({
      id: orderItems.id,
      productId: orderItems.productId,
      titleAr: orderItems.titleSnapshotAr,
      titleEn: orderItems.titleSnapshotEn,
      amount: orderItems.priceSnapshot,
      type: products.type,
      slug: products.slug,
    })
    .from(orderItems)
    .leftJoin(products, eq(products.id, orderItems.productId))
    .where(eq(orderItems.orderId, orderId));
  const downloadItems = items.filter((i) => i.productId && i.type && DOWNLOAD_TYPES.has(i.type));
  const files = await latestFiles(
    tx,
    downloadItems.map((i) => i.productId!),
  );
  const grants = downloadItems.flatMap((item) =>
    files
      .filter((f) => f.productId === item.productId)
      .map((f) => ({ orderItemId: item.id, userId, email: order.email, productFileId: f.id })),
  );
  if (grants.length > 0) await tx.insert(downloadGrants).ignore().values(grants);

  // 4. Consultation booking: book the held slot, or flag the order if someone else has it.
  const orderBookings = await tx
    .select({
      id: bookings.id,
      slotId: bookings.slotId,
      topic: bookings.topic,
      startsAt: consultationSlots.startsAt,
      endsAt: consultationSlots.endsAt,
    })
    .from(bookings)
    .innerJoin(consultationSlots, eq(consultationSlots.id, bookings.slotId))
    .where(eq(bookings.orderId, orderId));
  let flag: string | null = null;
  const confirmed: typeof orderBookings = [];
  for (const b of orderBookings) {
    if (await confirmSlot(tx, b.slotId, b.id, now)) {
      await tx.update(bookings).set({ status: "confirmed" }).where(eq(bookings.id, b.id));
      confirmed.push(b);
    } else {
      flag = "slot_taken";
    }
  }
  if (flag) await tx.update(orders).set({ flag }).where(eq(orders.id, orderId));

  // 5. Purchased products leave the customer's cart; free items are captured as leads.
  const productIds = items.flatMap((i) => (i.productId ? [i.productId] : []));
  const userCarts = await tx.select({ id: carts.id }).from(carts).where(eq(carts.userId, userId));
  if (userCarts.length > 0 && productIds.length > 0) {
    await tx.delete(cartItems).where(
      and(
        inArray(
          cartItems.cartId,
          userCarts.map((c) => c.id),
        ),
        inArray(cartItems.productId, productIds),
      ),
    );
  }
  const freeItems = items.filter((i) => i.amount === 0 && i.productId && i.slug);
  if (order.total === 0 && freeItems.length > 0) {
    await tx.insert(leads).values(
      freeItems.map((i) => ({
        email: order.email,
        name: order.name,
        source: `free:${i.slug}`.slice(0, 64),
        locale,
        productId: i.productId,
        phone: order.phone,
      })),
    );
  }

  // 6. Emails, queued in this transaction (sent after commit, retried by cron).
  const outboxIds: string[] = [];
  outboxIds.push(
    await enqueueEmail(tx, {
      kind: "order_confirmation",
      dedupeKey: `order_confirmation:${orderId}`,
      message: await orderConfirmationMessage(tx, orderId, { newAccount }),
    }),
  );
  for (const b of confirmed) {
    const data = {
      locale,
      number: order.number,
      name: order.name,
      email: order.email,
      startsAt: b.startsAt,
      topic: b.topic,
      meetingLink: null,
      ics: consultationIcs(b.id, b.startsAt, b.endsAt, order.email, locale),
    };
    outboxIds.push(
      await enqueueEmail(tx, {
        kind: "booking_confirmed",
        dedupeKey: `booking_confirmed:${b.id}`,
        message: await bookingConfirmedEmail(data),
      }),
    );
    if (env.ADMIN_NOTIFY_TO) {
      outboxIds.push(
        await enqueueEmail(tx, {
          kind: "admin_booking",
          dedupeKey: `admin_booking:${b.id}`,
          message: await adminBookingEmail(env.ADMIN_NOTIFY_TO, { ...data, phone: order.phone }),
        }),
      );
    }
  }
  if (env.ADMIN_NOTIFY_TO && (order.total > 0 || flag)) {
    outboxIds.push(
      await enqueueEmail(tx, {
        kind: "admin_new_order",
        dedupeKey: `admin_new_order:${orderId}`,
        message: await adminNewOrderEmail(env.ADMIN_NOTIFY_TO, {
          number: order.number,
          name: order.name,
          email: order.email,
          phone: order.phone,
          locale,
          items: items.map((i) => i.titleAr),
          total: order.total,
          flag,
          bookingAt: orderBookings[0]?.startsAt ?? null,
        }),
      }),
    );
  }
  return { fulfilled: true, outboxIds };
}

async function couponCodeOf(tx: Executor, couponId: string) {
  const [row] = await tx
    .select({ code: coupons.code })
    .from(coupons)
    .where(eq(coupons.id, couponId))
    .limit(1);
  return row?.code ?? null;
}

/** The customer's order confirmation, in the order's language. Also used by admin "resend". */
export async function orderConfirmationMessage(
  ex: Executor,
  orderId: string,
  options: { newAccount?: boolean } = {},
) {
  const [order] = await ex.select().from(orders).where(eq(orders.id, orderId)).limit(1);
  if (!order) throw new Error(`Order ${orderId} not found`);
  const locale: Locale = order.locale === "en" ? "en" : "ar";
  const items = await ex
    .select({
      titleAr: orderItems.titleSnapshotAr,
      titleEn: orderItems.titleSnapshotEn,
      amount: orderItems.priceSnapshot,
      type: products.type,
    })
    .from(orderItems)
    .leftJoin(products, eq(products.id, orderItems.productId))
    .where(eq(orderItems.orderId, orderId));
  const [booking] = await ex
    .select({ id: bookings.id })
    .from(bookings)
    .where(eq(bookings.orderId, orderId))
    .limit(1);
  return orderConfirmationEmail({
    locale,
    number: order.number,
    name: order.name,
    email: order.email,
    items: items.map((i) => ({
      title: localized({ titleAr: i.titleAr, titleEn: i.titleEn }, "title", locale),
      amount: i.amount,
    })),
    subtotal: order.subtotal,
    discount: order.discount,
    total: order.total,
    couponCode: order.couponId ? await couponCodeOf(ex, order.couponId) : null,
    hasDownloads: items.some((i) => i.type === "kit" || i.type === "file" || i.type === "free"),
    hasVideos: items.some((i) => i.type === "video"),
    hasService: items.some((i) => i.type === "service"),
    hasBooking: Boolean(booking),
    newAccount: options.newAccount ?? false,
  });
}

export function consultationIcs(
  bookingId: string,
  start: Date,
  end: Date,
  attendee: string,
  locale: Locale,
  sequence = 0,
): string {
  const from = /<([^>]+)>/.exec(env.EMAIL_FROM)?.[1] ?? env.EMAIL_FROM;
  return buildIcs({
    uid: `booking-${bookingId}@haqibatihealth.com`,
    start,
    end,
    summary: locale === "ar" ? `استشارة — ${BRAND.ar}` : `Consultation — ${BRAND.en}`,
    organizerName: BRAND[locale],
    organizerEmail: from,
    attendeeEmail: attendee,
    sequence,
  });
}

/** A failed payment attempt. The order stays payable: a later success still fulfils it. */
export async function markOrderFailed(ex: Executor, orderId: string): Promise<void> {
  await ex
    .update(orders)
    .set({ status: "failed" })
    .where(and(eq(orders.id, orderId), eq(orders.status, "pending")));
}

/** Refunded in Paymob: access ends (downloads and videos check the order status). */
/**
 * paid → refunded (Paymob refund webhook, or admin "mark as refunded"). Refunding ends access:
 * download grants expire now, and a consultation is cancelled with its slot reopened.
 * Returns false when the order was not paid (nothing changes).
 */
export async function markOrderRefunded(
  ex: Executor,
  orderId: string,
  now = new Date(),
): Promise<boolean> {
  const changed = affectedRows(
    await ex
      .update(orders)
      .set({ status: "refunded" })
      .where(and(eq(orders.id, orderId), eq(orders.status, "paid"))),
  );
  if (changed === 0) return false;
  const itemIds = (
    await ex.select({ id: orderItems.id }).from(orderItems).where(eq(orderItems.orderId, orderId))
  ).map((i) => i.id);
  if (itemIds.length > 0) {
    await ex
      .update(downloadGrants)
      .set({ expiresAt: now })
      .where(inArray(downloadGrants.orderItemId, itemIds));
  }
  const orderBookings = await ex
    .select({ id: bookings.id, slotId: bookings.slotId, status: bookings.status })
    .from(bookings)
    .where(eq(bookings.orderId, orderId));
  for (const b of orderBookings) {
    if (b.status === "confirmed" || b.status === "pending") {
      await ex.update(bookings).set({ status: "cancelled" }).where(eq(bookings.id, b.id));
      if (b.status === "confirmed") {
        await ex
          .update(consultationSlots)
          .set({ status: "open" })
          .where(and(eq(consultationSlots.id, b.slotId), eq(consultationSlots.status, "booked")));
      }
    }
  }
  return true;
}
