import "server-only";

import { and, asc, desc, eq, inArray, or } from "drizzle-orm";

import { db } from "@/db";
import {
  bookings,
  consultationSlots,
  downloadGrants,
  orderItems,
  orders,
  productFiles,
  products,
  productVideos,
} from "@/db/schema";

/**
 * What a customer owns (§5 /account). Everything is keyed by user id, and only paid orders
 * count, so a refund ends access.
 */

export async function ownedProductIds(userId: string): Promise<Set<string>> {
  const rows = await db
    .select({ productId: orderItems.productId })
    .from(orderItems)
    .innerJoin(orders, eq(orders.id, orderItems.orderId))
    .where(and(eq(orders.userId, userId), eq(orders.status, "paid")));
  return new Set(rows.flatMap((r) => (r.productId ? [r.productId] : [])));
}

export async function userOrders(userId: string) {
  const list = await db
    .select()
    .from(orders)
    .where(
      and(
        eq(orders.userId, userId),
        inArray(orders.status, ["paid", "refunded", "pending", "failed"]),
      ),
    )
    .orderBy(desc(orders.createdAt))
    .limit(100);
  if (list.length === 0) return [];
  const items = await db
    .select()
    .from(orderItems)
    .where(
      inArray(
        orderItems.orderId,
        list.map((o) => o.id),
      ),
    );
  return list.map((o) => ({ ...o, items: items.filter((i) => i.orderId === o.id) }));
}

export async function userDownloads(userId: string) {
  return db
    .select({
      grantId: downloadGrants.id,
      downloadsUsed: downloadGrants.downloadsUsed,
      maxDownloads: downloadGrants.maxDownloads,
      expiresAt: downloadGrants.expiresAt,
      filename: productFiles.filename,
      size: productFiles.size,
      titleAr: orderItems.titleSnapshotAr,
      titleEn: orderItems.titleSnapshotEn,
      orderNumber: orders.number,
      paidAt: orders.paidAt,
    })
    .from(downloadGrants)
    .innerJoin(productFiles, eq(productFiles.id, downloadGrants.productFileId))
    .innerJoin(orderItems, eq(orderItems.id, downloadGrants.orderItemId))
    .innerJoin(orders, eq(orders.id, orderItems.orderId))
    .where(and(eq(downloadGrants.userId, userId), eq(orders.status, "paid")))
    .orderBy(desc(orders.paidAt), asc(productFiles.filename));
}

export async function userVideos(userId: string) {
  const owned = [...(await ownedProductIds(userId))];
  if (owned.length === 0) return [];
  return db
    .select({
      id: productVideos.id,
      provider: productVideos.provider,
      videoRef: productVideos.videoRef,
      durationSeconds: productVideos.durationSeconds,
      titleAr: products.titleAr,
      titleEn: products.titleEn,
    })
    .from(productVideos)
    .innerJoin(products, eq(products.id, productVideos.productId))
    .where(inArray(productVideos.productId, owned))
    .orderBy(asc(products.sort), asc(productVideos.sort));
}

export async function userBookings(userId: string) {
  return db
    .select({
      id: bookings.id,
      status: bookings.status,
      topic: bookings.topic,
      meetingLink: bookings.meetingLink,
      startsAt: consultationSlots.startsAt,
      orderNumber: orders.number,
      orderStatus: orders.status,
    })
    .from(bookings)
    .innerJoin(consultationSlots, eq(consultationSlots.id, bookings.slotId))
    .innerJoin(orders, eq(orders.id, bookings.orderId))
    .where(
      and(
        eq(bookings.userId, userId),
        or(eq(orders.status, "paid"), eq(orders.status, "refunded")),
      ),
    )
    .orderBy(desc(consultationSlots.startsAt));
}
