import { and, eq } from "drizzle-orm";
import { afterAll, beforeEach, describe, expect, it } from "vitest";

import { db } from "@/db";
import {
  coupons,
  downloadGrants,
  emailOutbox,
  leads,
  orders,
  paymentEvents,
  user,
} from "@/db/schema";
import { resolveBuyer } from "@/lib/commerce/checkout";
import { consumeGrant } from "@/lib/commerce/grants";
import { createOrder } from "@/lib/commerce/orders";
import { deliverOutbox } from "@/lib/email/outbox";
import { testOutbox } from "@/lib/email/send";
import { handleProcessedCallback } from "@/lib/paymob/webhook";

import { cleanupFixtures, makeProduct, paymobCallback, uniqueEmail } from "../helpers/commerce";

const SECRET = process.env.PAYMOB_HMAC_SECRET!;

async function newOrder(options: { email?: string; locale?: "ar" | "en"; coupon?: string } = {}) {
  const kit = await makeProduct("kit", 14500, { files: 2 });
  const video = await makeProduct("video", 4900);
  const result = await createOrder({
    locale: options.locale ?? "ar",
    name: "Test Buyer",
    email: options.email ?? uniqueEmail(),
    phone: "+966500000000",
    userId: null,
    lines: [kit, video],
    couponCode: options.coupon,
  });
  if (!result.ok) throw new Error(result.error);
  return result.order;
}

async function orderRow(id: string) {
  return (await db.select().from(orders).where(eq(orders.id, id)))[0]!;
}

async function grantsOf(email: string) {
  return db.select().from(downloadGrants).where(eq(downloadGrants.email, email));
}

afterAll(cleanupFixtures);

beforeEach(() => {
  testOutbox.length = 0;
});

describe("orders", () => {
  it("creates a pending order with a sequential HQ number and exact totals", async () => {
    const a = await newOrder();
    const b = await newOrder();
    expect(a.number).toMatch(/^HQ-\d{5,}$/);
    expect(Number(b.number.slice(3))).toBe(Number(a.number.slice(3)) + 1);
    const row = await orderRow(a.id);
    expect(row).toMatchObject({ status: "pending", subtotal: 19400, discount: 0, total: 19400 });
  });

  it("refuses an unknown coupon", async () => {
    const kit = await makeProduct("kit", 10000);
    const result = await createOrder({
      locale: "ar",
      name: "X",
      email: uniqueEmail(),
      phone: null,
      userId: null,
      lines: [kit],
      couponCode: "NOPE",
    });
    expect(result).toEqual({ ok: false, error: "invalidCoupon" });
  });

  it("delivers a free order immediately: paid, account, lead, email", async () => {
    const free = await makeProduct("free", 0, { files: 1 });
    const email = uniqueEmail("free");
    const result = await createOrder({
      locale: "en",
      name: "Free Buyer",
      email,
      phone: null,
      userId: null,
      lines: [free],
    });
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    const row = await orderRow(result.order.id);
    expect(row.status).toBe("paid");
    expect(row.userId).toBeTruthy();
    expect(await grantsOf(email)).toHaveLength(1);
    expect(await db.select().from(leads).where(eq(leads.email, email))).toHaveLength(1);

    await deliverOutbox({ ids: result.order.outboxIds });
    const mail = testOutbox.find((m) => m.to === email);
    expect(mail?.subject).toContain(row.number);
    expect(mail?.html).toContain('dir="ltr"');
  });
});

describe("resolveBuyer (owner decision 2026-12-11)", () => {
  it("lets a guest with a new email buy, and asks an existing account to sign in", async () => {
    const fresh = uniqueEmail("new");
    expect(await resolveBuyer(fresh, null)).toEqual({ ok: true, userId: null, email: fresh });

    const existing = uniqueEmail("old");
    await db
      .insert(user)
      .values({ id: crypto.randomUUID(), name: "Old", email: existing, role: "customer" });
    expect(await resolveBuyer(existing.toUpperCase(), null)).toEqual({
      ok: false,
      error: "signInRequired",
    });
  });

  it("uses the session's account and email when signed in", async () => {
    const session = { user: { id: "u-1", email: "Me@Example.test" } };
    expect(await resolveBuyer("other@example.test", session)).toEqual({
      ok: true,
      userId: "u-1",
      email: "me@example.test",
    });
  });
});

describe("Paymob webhook", () => {
  it("fulfils once: paid, account created, grants, Arabic confirmation email", async () => {
    const email = uniqueEmail("paid");
    const order = await newOrder({ email });
    const { body, hmac } = paymobCallback(order);

    const first = await handleProcessedCallback(body, hmac, SECRET);
    expect(first).toMatchObject({ status: 200, result: "fulfilled" });
    const row = await orderRow(order.id);
    expect(row.status).toBe("paid");
    expect(row.paidAt).toBeInstanceOf(Date);
    expect(row.paymobTransactionId).toBe(String(body.obj.id));

    const [account] = await db.select().from(user).where(eq(user.email, email));
    expect(account?.role).toBe("customer");
    expect(row.userId).toBe(account?.id);
    expect(await grantsOf(email)).toHaveLength(2); // the kit's two files; the video has none

    await deliverOutbox({ ids: first.outboxIds });
    const mail = testOutbox.find((m) => m.to === email);
    expect(mail?.html).toContain('dir="rtl"');
    expect(mail?.html).toContain("/ar/account/downloads");
    expect(mail?.text).toContain(row.number);
  });

  it("is idempotent: a repeated delivery changes nothing", async () => {
    const email = uniqueEmail("dup");
    const order = await newOrder({ email });
    const { body, hmac } = paymobCallback(order);
    await handleProcessedCallback(body, hmac, SECRET);
    const again = await handleProcessedCallback(body, hmac, SECRET);
    expect(again).toMatchObject({ status: 200, result: "duplicate" });
    expect(await grantsOf(email)).toHaveLength(2);
    const queued = await db
      .select()
      .from(emailOutbox)
      .where(eq(emailOutbox.dedupeKey, `order_confirmation:${order.id}`));
    expect(queued).toHaveLength(1);
  });

  it("handles two simultaneous deliveries exactly once", async () => {
    const email = uniqueEmail("race");
    const order = await newOrder({ email });
    const { body, hmac } = paymobCallback(order);
    const results = await Promise.all([
      handleProcessedCallback(body, hmac, SECRET),
      handleProcessedCallback(body, hmac, SECRET),
    ]);
    expect(results.map((r) => r.result).sort()).toEqual(["duplicate", "fulfilled"]);
    expect(await grantsOf(email)).toHaveLength(2);
  });

  it("rejects a bad HMAC and logs it", async () => {
    const order = await newOrder();
    const { body } = paymobCallback(order);
    const outcome = await handleProcessedCallback(body, "0".repeat(128), SECRET);
    expect(outcome).toMatchObject({ status: 401, result: "invalid" });
    expect((await orderRow(order.id)).status).toBe("pending");

    // Tampering with the amount after signing also fails.
    const signed = paymobCallback(order);
    const tampered = { ...signed.body, obj: { ...signed.body.obj, amount_cents: 1 } };
    expect((await handleProcessedCallback(tampered, signed.hmac, SECRET)).status).toBe(401);
    const invalid = await db.select().from(paymentEvents).where(eq(paymentEvents.hmacValid, false));
    expect(invalid.length).toBeGreaterThanOrEqual(2);
  });

  it("does not fulfil when the paid amount differs from the order", async () => {
    const order = await newOrder();
    const { body, hmac } = paymobCallback(order, { amount_cents: order.total - 100 });
    expect((await handleProcessedCallback(body, hmac, SECRET)).result).toBe("amountMismatch");
    expect((await orderRow(order.id)).status).toBe("pending");
  });

  it("a failed attempt marks the order failed; a later success still fulfils it", async () => {
    const email = uniqueEmail("retry");
    const order = await newOrder({ email });
    const fail = paymobCallback(order, { success: false });
    expect((await handleProcessedCallback(fail.body, fail.hmac, SECRET)).result).toBe("failed");
    expect((await orderRow(order.id)).status).toBe("failed");
    expect(await grantsOf(email)).toHaveLength(0);

    const ok = paymobCallback(order);
    expect((await handleProcessedCallback(ok.body, ok.hmac, SECRET)).result).toBe("fulfilled");
    expect((await orderRow(order.id)).status).toBe("paid");
  });

  it("a refund ends download access", async () => {
    const email = uniqueEmail("refund");
    const order = await newOrder({ email });
    const paid = paymobCallback(order);
    await handleProcessedCallback(paid.body, paid.hmac, SECRET);
    const refund = paymobCallback(order, { is_refunded: true, id: Number(paid.body.obj.id) });
    expect((await handleProcessedCallback(refund.body, refund.hmac, SECRET)).result).toBe(
      "refunded",
    );
    expect((await orderRow(order.id)).status).toBe("refunded");
    const [grant] = await grantsOf(email);
    expect(await consumeGrant(grant!.id, grant!.userId!)).toEqual({ ok: false, error: "notFound" });
  });

  it("counts coupon use only when the order is paid", async () => {
    const code = `T${crypto.randomUUID().slice(0, 8).toUpperCase()}`;
    await db.insert(coupons).values({ code, type: "percent", value: 10 });
    const order = await newOrder({ coupon: code.toLowerCase() });
    expect((await orderRow(order.id)).discount).toBe(1940);
    const used = async () =>
      (await db.select().from(coupons).where(eq(coupons.code, code)))[0]!.usedCount;
    expect(await used()).toBe(0);
    const { body, hmac } = paymobCallback(order);
    await handleProcessedCallback(body, hmac, SECRET);
    expect(await used()).toBe(1);
  });
});

describe("download grants", () => {
  async function paidGrant(maxDownloads = 10) {
    const email = uniqueEmail("dl");
    const order = await newOrder({ email });
    const { body, hmac } = paymobCallback(order);
    await handleProcessedCallback(body, hmac, SECRET);
    const [grant] = await grantsOf(email);
    await db.update(downloadGrants).set({ maxDownloads }).where(eq(downloadGrants.id, grant!.id));
    return grant!;
  }

  it("allows exactly maxDownloads uses", async () => {
    const grant = await paidGrant(3);
    const results = [];
    for (let i = 0; i < 4; i++) results.push(await consumeGrant(grant.id, grant.userId!));
    expect(results.slice(0, 3).every((r) => r.ok)).toBe(true);
    expect(results[3]).toEqual({ ok: false, error: "exhausted" });
  });

  it("never exceeds the limit under parallel clicks", async () => {
    const grant = await paidGrant(10);
    const results = await Promise.all(
      Array.from({ length: 15 }, () => consumeGrant(grant.id, grant.userId!)),
    );
    expect(results.filter((r) => r.ok)).toHaveLength(10);
    const [row] = await db.select().from(downloadGrants).where(eq(downloadGrants.id, grant.id));
    expect(row?.downloadsUsed).toBe(10);
  });

  it("refuses expired grants and other users' grants", async () => {
    const grant = await paidGrant();
    expect(await consumeGrant(grant.id, "someone-else")).toEqual({ ok: false, error: "notFound" });
    await db
      .update(downloadGrants)
      .set({ expiresAt: new Date(Date.now() - 1000) })
      .where(and(eq(downloadGrants.id, grant.id)));
    expect(await consumeGrant(grant.id, grant.userId!)).toEqual({ ok: false, error: "expired" });
  });
});
