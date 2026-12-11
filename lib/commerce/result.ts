import "server-only";

import { eq } from "drizzle-orm";
import { connection } from "next/server";
import { z } from "zod";

import { db } from "@/db";
import { bookings, orders } from "@/db/schema";

/** Minimal, non-personal view of an order for the result pages (looked up by its unguessable id). */
export async function orderResult(ref: unknown) {
  await connection();
  const id = z.uuid().safeParse(ref);
  if (!id.success) return null;
  const [row] = await db
    .select({
      number: orders.number,
      status: orders.status,
      total: orders.total,
      flag: orders.flag,
    })
    .from(orders)
    .where(eq(orders.id, id.data))
    .limit(1);
  if (!row) return null;
  const [booking] = await db
    .select({ id: bookings.id })
    .from(bookings)
    .where(eq(bookings.orderId, id.data))
    .limit(1);
  return { ...row, isBooking: Boolean(booking) };
}
