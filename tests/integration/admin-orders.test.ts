import { eq, inArray } from "drizzle-orm";
import { afterAll, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("next/headers", async () => (await import("../helpers/admin")).mockModules().headers);
vi.mock("next/cache", async () => (await import("../helpers/admin")).mockModules().cache);
vi.mock("next/server", async (importOriginal) =>
  (await import("../helpers/admin")).serverMock(importOriginal),
);
vi.mock("@/lib/auth/auth", async () => (await import("../helpers/admin")).mockModules().auth);

import { db, pool } from "@/db";
import { auditLog, downloadGrants, emailOutbox, orderItems, orders, user } from "@/db/schema";
import {
  markPaidAction,
  markRefundedAction,
  regenerateGrantsAction,
  resendConfirmationAction,
  resendMagicLinkAction,
  updateGrantAction,
} from "@/lib/actions/admin/orders";
import { createOrder } from "@/lib/commerce/orders";
import { productFiles } from "@/db/schema";

import { cleanupAdminUsers, magicLinks, signInAs, signOut } from "../helpers/admin";
import { cleanupFixtures, makeProduct, uniqueEmail } from "../helpers/commerce";

const orderIds: string[] = [];

async function pendingKitOrder(files = 1) {
  const kit = await makeProduct("kit", 29900, { files });
  const result = await createOrder({
    locale: "ar",
    name: "عميل",
    email: uniqueEmail("admin-order"),
    phone: "+966554889296",
    userId: null,
    lines: [kit],
  });
  if (!result.ok) throw new Error(result.error);
  orderIds.push(result.order.id);
  return { orderId: result.order.id, kit };
}

async function grantsOf(orderId: string) {
  return db
    .select({
      id: downloadGrants.id,
      expiresAt: downloadGrants.expiresAt,
      maxDownloads: downloadGrants.maxDownloads,
    })
    .from(downloadGrants)
    .innerJoin(orderItems, eq(orderItems.id, downloadGrants.orderItemId))
    .where(eq(orderItems.orderId, orderId));
}

beforeEach(() => signOut());

afterAll(async () => {
  if (orderIds.length) {
    const emails = (
      await db.select({ email: orders.email }).from(orders).where(inArray(orders.id, orderIds))
    ).map((o) => o.email);
    await db.delete(orders).where(inArray(orders.id, orderIds));
    if (emails.length) await db.delete(user).where(inArray(user.email, emails));
  }
  await cleanupFixtures();
  await cleanupAdminUsers();
  await pool.end();
});

describe("order permissions", () => {
  it("editors cannot touch orders or customers", async () => {
    const { orderId } = await pendingKitOrder();
    await signInAs("editor");
    expect(await markPaidAction({ id: orderId, reason: "دفع تحويل بنكي" })).toEqual({
      ok: false,
      error: "forbidden",
    });
    expect(await resendMagicLinkAction({ id: "x" })).toEqual({ ok: false, error: "forbidden" });
    const [order] = await db.select().from(orders).where(eq(orders.id, orderId));
    expect(order?.status).toBe("pending");
  });
});

describe("manual mark as paid", () => {
  it("needs a reason, fulfils once (grants + emails), and audits the reason", async () => {
    const { orderId } = await pendingKitOrder();
    const actor = await signInAs("admin");

    expect(await markPaidAction({ id: orderId, reason: "" })).toMatchObject({
      ok: false,
      fieldErrors: { reason: ["required"] },
    });

    expect(await markPaidAction({ id: orderId, reason: "تحويل بنكي مؤكد" })).toEqual({
      ok: true,
      data: undefined,
    });
    const [order] = await db.select().from(orders).where(eq(orders.id, orderId));
    expect(order?.status).toBe("paid");
    expect(await grantsOf(orderId)).toHaveLength(1);
    const confirmation = await db
      .select()
      .from(emailOutbox)
      .where(eq(emailOutbox.dedupeKey, `order_confirmation:${orderId}`));
    expect(confirmation).toHaveLength(1);

    expect(await markPaidAction({ id: orderId, reason: "مرة أخرى بالخطأ" })).toEqual({
      ok: false,
      error: "alreadyDone",
    });
    const entries = await db.select().from(auditLog).where(eq(auditLog.entityId, orderId));
    expect(entries.filter((e) => e.action === "order.mark_paid")).toEqual([
      expect.objectContaining({ actorId: actor.id, reason: "تحويل بنكي مؤكد" }),
    ]);
  });
});

describe("manual mark as refunded", () => {
  it("closes downloads and cannot run twice", async () => {
    const { orderId } = await pendingKitOrder();
    await signInAs("owner");
    await markPaidAction({ id: orderId, reason: "دفع خارج الموقع" });
    expect(await markRefundedAction({ id: orderId, reason: "استرداد من لوحة Paymob" })).toEqual({
      ok: true,
      data: undefined,
    });
    const [order] = await db.select().from(orders).where(eq(orders.id, orderId));
    expect(order?.status).toBe("refunded");
    const grants = await grantsOf(orderId);
    expect(grants[0]?.expiresAt?.getTime()).toBeLessThanOrEqual(Date.now());
    expect(await markRefundedAction({ id: orderId, reason: "استرداد مكرر" })).toEqual({
      ok: false,
      error: "alreadyDone",
    });
    // A refunded order's grants cannot be re-extended.
    expect(await updateGrantAction({ id: grants[0]!.id, maxDownloads: 50, expiresOn: "" })).toEqual(
      { ok: false, error: "conflict" },
    );
  });
});

describe("grants", () => {
  it("extends a grant until the end of a Riyadh day", async () => {
    const { orderId } = await pendingKitOrder();
    await signInAs("owner");
    await markPaidAction({ id: orderId, reason: "دفع خارج الموقع" });
    const [grant] = await grantsOf(orderId);
    expect(
      await updateGrantAction({ id: grant!.id, maxDownloads: 25, expiresOn: "2027-01-31" }),
    ).toMatchObject({ ok: true });
    const [after] = await grantsOf(orderId);
    expect(after?.maxDownloads).toBe(25);
    // 2027-02-01 00:00 Riyadh = 2027-01-31 21:00 UTC.
    expect(after?.expiresAt?.toISOString()).toBe("2027-01-31T21:00:00.000Z");
    expect(
      await updateGrantAction({ id: grant!.id, maxDownloads: 25, expiresOn: "31/01/2027" }),
    ).toMatchObject({ ok: false, error: "invalid" });
  });

  it("adds grants for files uploaded after the purchase", async () => {
    const { orderId, kit } = await pendingKitOrder(0);
    await signInAs("owner");
    await markPaidAction({ id: orderId, reason: "دفع خارج الموقع" });
    expect(await grantsOf(orderId)).toHaveLength(0);
    await db
      .insert(productFiles)
      .values({
        productId: kit.productId,
        r2Key: `test/${crypto.randomUUID()}/late.pdf`,
        filename: "late.pdf",
        size: 10,
        mime: "application/pdf",
      });
    expect(await regenerateGrantsAction({ id: orderId })).toEqual({ ok: true, data: { added: 1 } });
    expect(await regenerateGrantsAction({ id: orderId })).toEqual({ ok: true, data: { added: 0 } });
  });
});

describe("resend", () => {
  it("queues a new confirmation each time, only for paid orders", async () => {
    const { orderId } = await pendingKitOrder();
    await signInAs("admin");
    expect(await resendConfirmationAction({ id: orderId })).toEqual({
      ok: false,
      error: "conflict",
    });
    await markPaidAction({ id: orderId, reason: "دفع خارج الموقع" });
    await resendConfirmationAction({ id: orderId });
    await resendConfirmationAction({ id: orderId });
    const rows = await db
      .select()
      .from(emailOutbox)
      .where(eq(emailOutbox.kind, "order_confirmation"));
    expect(
      rows.filter((r) => r.dedupeKey.startsWith(`order_confirmation:${orderId}`)),
    ).toHaveLength(3);
  });

  it("sends magic links to customers only", async () => {
    const { orderId } = await pendingKitOrder();
    const staff = await signInAs("admin");
    await markPaidAction({ id: orderId, reason: "دفع خارج الموقع" });
    const [order] = await db.select().from(orders).where(eq(orders.id, orderId));
    magicLinks.length = 0;
    expect(await resendMagicLinkAction({ id: order!.userId! })).toEqual({
      ok: true,
      data: undefined,
    });
    expect(magicLinks).toHaveLength(1);
    expect(await resendMagicLinkAction({ id: staff.id })).toEqual({
      ok: false,
      error: "forbidden",
    });
  });
});
