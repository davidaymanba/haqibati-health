import "server-only";

import { and, eq, inArray } from "drizzle-orm";
import { after } from "next/server";
import type { z } from "zod";

import { db } from "@/db";
import { downloadGrants, orderItems, orders, products } from "@/db/schema";
import { addDays, riyadhToUtc } from "@/lib/booking/time";
import {
  fulfillOrder,
  latestFiles,
  markOrderRefunded,
  orderConfirmationMessage,
} from "@/lib/commerce/orders";
import { deliverOutbox, enqueueEmail } from "@/lib/email/outbox";
import type { grantUpdateSchema } from "@/lib/validation/admin/orders";

import { type AdminContext, AdminError } from "./action";
import { audit } from "./audit";

/**
 * Admin order operations (§8 Orders). Money never moves from here (owner decision 2026-12-12):
 * "mark as paid" records a payment taken outside the site, "mark as refunded" records a refund
 * made in the Paymob dashboard. Both require a reason and are audit-logged.
 */

const DOWNLOAD_TYPES = new Set(["kit", "file", "free"]);

function deliverLater(ids: string[]) {
  if (ids.length > 0) after(() => deliverOutbox({ ids }));
}

/** pending/failed/cancelled → paid, through the same fulfilment as a real payment. */
export async function markPaid(orderId: string, reason: string, ctx: AdminContext) {
  const outboxIds = await db.transaction(async (tx) => {
    const result = await fulfillOrder(tx, orderId, { now: new Date() });
    if (!result.fulfilled) {
      const [exists] = await tx
        .select({ id: orders.id })
        .from(orders)
        .where(eq(orders.id, orderId));
      throw new AdminError(exists ? "alreadyDone" : "notFound");
    }
    await audit(tx, ctx, { action: "order.mark_paid", entity: "order", entityId: orderId, reason });
    return result.outboxIds;
  });
  deliverLater(outboxIds);
}

export async function markRefunded(orderId: string, reason: string, ctx: AdminContext) {
  await db.transaction(async (tx) => {
    if (!(await markOrderRefunded(tx, orderId))) {
      const [exists] = await tx
        .select({ id: orders.id })
        .from(orders)
        .where(eq(orders.id, orderId));
      throw new AdminError(exists ? "alreadyDone" : "notFound");
    }
    await audit(tx, ctx, {
      action: "order.mark_refunded",
      entity: "order",
      entityId: orderId,
      reason,
    });
  });
}

/** Sends the confirmation again (customer lost it). A new outbox row each time. */
export async function resendConfirmation(orderId: string, ctx: AdminContext) {
  const id = await db.transaction(async (tx) => {
    const [order] = await tx
      .select({ status: orders.status })
      .from(orders)
      .where(eq(orders.id, orderId));
    if (!order) throw new AdminError("notFound");
    if (order.status !== "paid") throw new AdminError("conflict");
    const id = await enqueueEmail(tx, {
      kind: "order_confirmation",
      dedupeKey: `order_confirmation:${orderId}:resend:${crypto.randomUUID()}`,
      message: await orderConfirmationMessage(tx, orderId),
    });
    await audit(tx, ctx, {
      action: "order.resend_confirmation",
      entity: "order",
      entityId: orderId,
    });
    return id;
  });
  deliverLater([id]);
}

/**
 * Adds grants for files the order should have but does not (e.g. the kit's files were uploaded
 * after the purchase, or a new version replaced them). Existing grants are kept.
 */
export async function regenerateGrants(
  orderId: string,
  ctx: AdminContext,
): Promise<{ added: number }> {
  return db.transaction(async (tx) => {
    const [order] = await tx.select().from(orders).where(eq(orders.id, orderId));
    if (!order) throw new AdminError("notFound");
    if (order.status !== "paid") throw new AdminError("conflict");
    const items = await tx
      .select({ id: orderItems.id, productId: orderItems.productId, type: products.type })
      .from(orderItems)
      .leftJoin(products, eq(products.id, orderItems.productId))
      .where(eq(orderItems.orderId, orderId));
    const downloadItems = items.filter((i) => i.productId && i.type && DOWNLOAD_TYPES.has(i.type));
    const files = await latestFiles(
      tx,
      downloadItems.map((i) => i.productId!),
    );
    const wanted = downloadItems.flatMap((item) =>
      files
        .filter((f) => f.productId === item.productId)
        .map((f) => ({
          orderItemId: item.id,
          userId: order.userId,
          email: order.email,
          productFileId: f.id,
        })),
    );
    if (wanted.length === 0) return { added: 0 };
    const existing = await tx
      .select({
        orderItemId: downloadGrants.orderItemId,
        productFileId: downloadGrants.productFileId,
      })
      .from(downloadGrants)
      .where(
        inArray(
          downloadGrants.orderItemId,
          wanted.map((w) => w.orderItemId),
        ),
      );
    const have = new Set(existing.map((e) => `${e.orderItemId}:${e.productFileId}`));
    const missing = wanted.filter((w) => !have.has(`${w.orderItemId}:${w.productFileId}`));
    if (missing.length > 0) await tx.insert(downloadGrants).ignore().values(missing);
    await audit(tx, ctx, {
      action: "order.regenerate_grants",
      entity: "order",
      entityId: orderId,
      diff: { added: missing.length },
    });
    return { added: missing.length };
  });
}

/** Extend a grant: more downloads, or a later (or no) expiry. */
export async function updateGrant(input: z.output<typeof grantUpdateSchema>, ctx: AdminContext) {
  await db.transaction(async (tx) => {
    const [grant] = await tx
      .select({
        id: downloadGrants.id,
        maxDownloads: downloadGrants.maxDownloads,
        expiresAt: downloadGrants.expiresAt,
        orderId: orderItems.orderId,
      })
      .from(downloadGrants)
      .innerJoin(orderItems, eq(orderItems.id, downloadGrants.orderItemId))
      .where(eq(downloadGrants.id, input.id));
    if (!grant) throw new AdminError("notFound");
    const [order] = await tx
      .select({ status: orders.status })
      .from(orders)
      .where(eq(orders.id, grant.orderId));
    if (order?.status !== "paid") throw new AdminError("conflict"); // refunded orders stay closed
    // Access lasts until the end of the chosen Riyadh day.
    const expiresAt = input.expiresOn ? riyadhToUtc(addDays(input.expiresOn, 1), 0) : null;
    await tx
      .update(downloadGrants)
      .set({ maxDownloads: input.maxDownloads, expiresAt })
      .where(and(eq(downloadGrants.id, input.id)));
    await audit(tx, ctx, {
      action: "grant.update",
      entity: "order",
      entityId: grant.orderId,
      diff: {
        grant: input.id,
        maxDownloads: [grant.maxDownloads, input.maxDownloads],
        expiresAt: [grant.expiresAt, expiresAt],
      },
    });
  });
}
