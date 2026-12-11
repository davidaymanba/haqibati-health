import "server-only";

import { and, eq, lt } from "drizzle-orm";

import { db } from "@/db";
import { orders } from "@/db/schema";
import { affectedRows } from "@/db/tx";
import { releaseExpiredHolds } from "@/lib/booking/hold";
import { deliverOutbox } from "@/lib/email/outbox";

/** Unpaid orders older than this are cancelled. A late payment still fulfils them (orders.ts). */
export const STALE_ORDER_MS = 2 * 60 * 60 * 1000;

/** Periodic housekeeping (§7.5): expired holds, abandoned orders, email retries. */
export async function runCleanup(now = new Date()) {
  const holdsReleased = await releaseExpiredHolds(now);
  const ordersCancelled = affectedRows(
    await db
      .update(orders)
      .set({ status: "cancelled" })
      .where(
        and(
          eq(orders.status, "pending"),
          lt(orders.createdAt, new Date(now.getTime() - STALE_ORDER_MS)),
        ),
      ),
  );
  const emails = await deliverOutbox({ now, limit: 100 });
  return { holdsReleased, ordersCancelled, emailsSent: emails.sent, emailsFailed: emails.failed };
}
