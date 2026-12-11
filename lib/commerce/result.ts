import "server-only";

import { eq } from "drizzle-orm";
import { z } from "zod";

import { db } from "@/db";
import { orders } from "@/db/schema";

/** Minimal, non-personal view of an order for the result pages (looked up by its unguessable id). */
export async function orderResult(ref: unknown) {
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
  return row ?? null;
}
