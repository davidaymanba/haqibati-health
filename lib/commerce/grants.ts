import "server-only";

import { and, eq, gt, isNull, lt, or, sql } from "drizzle-orm";

import { db } from "@/db";
import { downloadGrants, orderItems, orders, productFiles } from "@/db/schema";
import { affectedRows } from "@/db/tx";

/**
 * Download grants (§7.3). A download is allowed when the grant belongs to the user, its order
 * is paid, it has uses left and has not expired. The counter is consumed by one atomic
 * UPDATE whose WHERE re-checks every condition, so parallel clicks can't exceed the limit.
 */

export type ConsumeResult =
  | { ok: true; r2Key: string; filename: string; remaining: number }
  | { ok: false; error: "notFound" | "exhausted" | "expired" };

export async function consumeGrant(
  grantId: string,
  userId: string,
  now = new Date(),
): Promise<ConsumeResult> {
  const [grant] = await db
    .select({
      id: downloadGrants.id,
      downloadsUsed: downloadGrants.downloadsUsed,
      maxDownloads: downloadGrants.maxDownloads,
      expiresAt: downloadGrants.expiresAt,
      r2Key: productFiles.r2Key,
      filename: productFiles.filename,
      orderStatus: orders.status,
    })
    .from(downloadGrants)
    .innerJoin(productFiles, eq(productFiles.id, downloadGrants.productFileId))
    .innerJoin(orderItems, eq(orderItems.id, downloadGrants.orderItemId))
    .innerJoin(orders, eq(orders.id, orderItems.orderId))
    .where(and(eq(downloadGrants.id, grantId), eq(downloadGrants.userId, userId)))
    .limit(1);
  // Someone else's grant looks exactly like a missing one.
  if (!grant || grant.orderStatus !== "paid") return { ok: false, error: "notFound" };
  if (grant.expiresAt && grant.expiresAt <= now) return { ok: false, error: "expired" };

  const consumed = affectedRows(
    await db
      .update(downloadGrants)
      .set({ downloadsUsed: sql`${downloadGrants.downloadsUsed} + 1` })
      .where(
        and(
          eq(downloadGrants.id, grantId),
          eq(downloadGrants.userId, userId),
          lt(downloadGrants.downloadsUsed, downloadGrants.maxDownloads),
          or(isNull(downloadGrants.expiresAt), gt(downloadGrants.expiresAt, now)),
        ),
      ),
  );
  if (consumed === 0) return { ok: false, error: "exhausted" };
  return {
    ok: true,
    r2Key: grant.r2Key,
    filename: grant.filename,
    remaining: Math.max(grant.maxDownloads - grant.downloadsUsed - 1, 0),
  };
}
