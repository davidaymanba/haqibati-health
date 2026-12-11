import "server-only";

import { desc, eq } from "drizzle-orm";
import { z } from "zod";

import { db } from "@/db";
import { orders, paymentEvents, payments } from "@/db/schema";
import { isDuplicateKey } from "@/db/tx";
import { fulfillOrder, markOrderFailed, markOrderRefunded } from "@/lib/commerce/orders";

import { processedHmacString, verifyHmac } from "./hmac";

/**
 * Transaction processed callback (§7.2): the only thing that marks an order paid.
 *   1. Verify the HMAC (invalid → logged, 401, nothing else happens).
 *   2. Record the event under an idempotency key in the same transaction as its effects, so a
 *      duplicate delivery is a no-op and a crash mid-way leaves nothing half-done (Paymob retries).
 *   3. Check amount and currency against the order, then fulfil / fail / refund.
 */

const callbackSchema = z.object({
  type: z.string(),
  obj: z.record(z.string(), z.unknown()),
});

const transactionSchema = z.object({
  id: z.union([z.number(), z.string()]).transform(String),
  success: z.boolean(),
  pending: z.boolean(),
  is_refunded: z.boolean().optional().default(false),
  is_voided: z.boolean().optional().default(false),
  amount_cents: z.number().int(),
  currency: z.string(),
  order: z.object({
    id: z.union([z.number(), z.string()]).transform(String),
    merchant_order_id: z.union([z.string(), z.number()]).transform(String).nullish(),
  }),
});

export type WebhookOutcome = {
  status: number;
  result:
    | "invalid"
    | "ignored"
    | "duplicate"
    | "unknownOrder"
    | "amountMismatch"
    | "fulfilled"
    | "alreadyPaid"
    | "failed"
    | "refunded"
    | "pending";
  outboxIds: string[];
};

function stateOf(t: z.infer<typeof transactionSchema>): string {
  if (t.is_refunded) return "refunded";
  if (t.is_voided) return "voided";
  if (t.pending) return "pending";
  return t.success ? "success" : "failed";
}

async function logEvent(values: {
  eventType: string;
  idempotencyKey: string;
  hmacValid: boolean;
  payload: unknown;
  error?: string;
  orderId?: string | null;
}) {
  await db
    .insert(paymentEvents)
    .values({ provider: "paymob", ...values, error: values.error?.slice(0, 1000) });
}

async function findOrder(merchantOrderId: string | null | undefined, paymobOrderId: string) {
  if (merchantOrderId && z.uuid().safeParse(merchantOrderId).success) {
    const [row] = await db.select().from(orders).where(eq(orders.id, merchantOrderId)).limit(1);
    if (row) return row;
  }
  const [row] = await db
    .select()
    .from(orders)
    .where(eq(orders.paymobOrderId, paymobOrderId))
    .limit(1);
  return row;
}

export async function handleProcessedCallback(
  body: unknown,
  hmac: string | null,
  hmacSecret: string,
  now = new Date(),
): Promise<WebhookOutcome> {
  const parsed = callbackSchema.safeParse(body);
  if (!parsed.success) {
    await logEvent({
      eventType: "malformed",
      idempotencyKey: `malformed:${crypto.randomUUID()}`,
      hmacValid: false,
      payload: body ?? null,
    });
    return { status: 400, result: "invalid", outboxIds: [] };
  }
  const { type, obj } = parsed.data;

  let valid = false;
  try {
    valid = verifyHmac(processedHmacString(obj), hmac, hmacSecret);
  } catch {
    valid = false;
  }
  if (!valid) {
    await logEvent({
      eventType: type,
      idempotencyKey: `invalid:${crypto.randomUUID()}`,
      hmacValid: false,
      payload: body,
    });
    return { status: 401, result: "invalid", outboxIds: [] };
  }

  if (type !== "TRANSACTION") {
    // e.g. TOKEN (saved cards): not used yet, but kept for the record.
    await logEvent({
      eventType: type,
      idempotencyKey: `other:${type}:${crypto.randomUUID()}`,
      hmacValid: true,
      payload: body,
    });
    return { status: 200, result: "ignored", outboxIds: [] };
  }

  const txn = transactionSchema.safeParse(obj);
  if (!txn.success) {
    await logEvent({
      eventType: type,
      idempotencyKey: `malformed:${crypto.randomUUID()}`,
      hmacValid: true,
      payload: body,
      error: "Unexpected transaction shape",
    });
    return { status: 400, result: "invalid", outboxIds: [] };
  }
  const t = txn.data;
  const state = stateOf(t);
  const idempotencyKey = `paymob:txn:${t.id}:${state}`;

  const order = await findOrder(t.order.merchant_order_id, t.order.id);
  if (!order) {
    try {
      await logEvent({
        eventType: `transaction.${state}`,
        idempotencyKey,
        hmacValid: true,
        payload: body,
        error: "Unknown order",
      });
    } catch (error) {
      if (!isDuplicateKey(error)) throw error;
    }
    return { status: 200, result: "unknownOrder", outboxIds: [] };
  }

  try {
    return await db.transaction(async (tx) => {
      const eventId = crypto.randomUUID();
      const [payment] = await tx
        .select()
        .from(payments)
        .where(eq(payments.orderId, order.id))
        .orderBy(desc(payments.createdAt))
        .limit(1);
      // Throws ER_DUP_ENTRY for a repeated delivery: the whole transaction rolls back.
      await tx.insert(paymentEvents).values({
        id: eventId,
        provider: "paymob",
        eventType: `transaction.${state}`,
        idempotencyKey,
        hmacValid: true,
        payload: body,
        orderId: order.id,
        paymentId: payment?.id ?? null,
      });
      const done = async (
        result: WebhookOutcome["result"],
        outboxIds: string[] = [],
        error?: string,
      ) => {
        await tx
          .update(paymentEvents)
          .set({ processedAt: now, error: error ?? null })
          .where(eq(paymentEvents.id, eventId));
        return { status: 200, result, outboxIds };
      };
      const setPayment = async (status: (typeof payments.$inferSelect)["status"]) => {
        if (payment) await tx.update(payments).set({ status }).where(eq(payments.id, payment.id));
      };

      if (state === "pending") return done("pending");
      if (state === "refunded" || state === "voided") {
        await setPayment("refunded");
        await markOrderRefunded(tx, order.id);
        return done("refunded");
      }
      if (state === "failed") {
        await setPayment("failed");
        await markOrderFailed(tx, order.id);
        return done("failed");
      }
      // success
      if (t.amount_cents !== order.total || t.currency.toUpperCase() !== order.currency) {
        return done(
          "amountMismatch",
          [],
          `Paid ${t.amount_cents} ${t.currency}, order total ${order.total} ${order.currency}`,
        );
      }
      await setPayment("succeeded");
      if (!order.paymobOrderId) {
        await tx.update(orders).set({ paymobOrderId: t.order.id }).where(eq(orders.id, order.id));
      }
      const result = await fulfillOrder(tx, order.id, { now, transactionId: t.id });
      return done(result.fulfilled ? "fulfilled" : "alreadyPaid", result.outboxIds);
    });
  } catch (error) {
    if (isDuplicateKey(error)) return { status: 200, result: "duplicate", outboxIds: [] };
    // Record the failure outside the rolled-back transaction, then let Paymob retry.
    await logEvent({
      eventType: `transaction.${state}`,
      idempotencyKey: `error:${crypto.randomUUID()}`,
      hmacValid: true,
      payload: body,
      orderId: order.id,
      error: error instanceof Error ? error.message : String(error),
    }).catch(() => undefined);
    throw error;
  }
}
