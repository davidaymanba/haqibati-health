import "server-only";

import {
  and,
  asc,
  count,
  desc,
  eq,
  exists,
  gte,
  isNotNull,
  like,
  lt,
  or,
  type SQL,
  sql,
} from "drizzle-orm";
import { z } from "zod";

import { db } from "@/db";
import {
  auditLog,
  bookings,
  consultationSlots,
  downloadGrants,
  orderItems,
  orders,
  paymentEvents,
  payments,
  productFiles,
  user,
} from "@/db/schema";
import { ORDER_STATUSES } from "@/db/schema/commerce";
import { addDays, riyadhToUtc } from "@/lib/booking/time";

import { PAGE_SIZE, likeTerm, parseList } from "../pagination";

const day = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/)
  .optional()
  .catch(undefined);

export const orderFilters = z.object({
  status: z.enum(ORDER_STATUSES).optional().catch(undefined),
  from: day,
  to: day,
  product: z.uuid().optional().catch(undefined),
  flagged: z.literal("1").optional().catch(undefined),
});

export type OrderFilters = z.infer<typeof orderFilters> & { q?: string };

/** WHERE for the orders table and its CSV export (same filters). Dates are Riyadh days. */
export function orderWhere(f: OrderFilters): SQL | undefined {
  const where: SQL[] = [];
  if (f.q) {
    const term = likeTerm(f.q);
    where.push(
      or(
        like(orders.number, term),
        like(orders.email, term),
        like(orders.name, term),
        like(orders.phone, term),
      )!,
    );
  }
  if (f.status) where.push(eq(orders.status, f.status));
  if (f.from) where.push(gte(orders.createdAt, riyadhToUtc(f.from, 0)));
  if (f.to) where.push(lt(orders.createdAt, riyadhToUtc(addDays(f.to, 1), 0)));
  if (f.flagged) where.push(isNotNull(orders.flag));
  if (f.product) {
    where.push(
      exists(
        db
          .select({ one: sql`1` })
          .from(orderItems)
          .where(and(eq(orderItems.orderId, orders.id), eq(orderItems.productId, f.product))),
      ),
    );
  }
  return where.length ? and(...where) : undefined;
}

export async function listOrders(raw: Record<string, string | string[] | undefined>) {
  const params = parseList(raw, orderFilters);
  const where = orderWhere(params);
  const [rows, [total]] = await Promise.all([
    db
      .select({
        id: orders.id,
        number: orders.number,
        name: orders.name,
        email: orders.email,
        total: orders.total,
        status: orders.status,
        flag: orders.flag,
        createdAt: orders.createdAt,
        items:
          sql<number>`(SELECT COUNT(*) FROM ${orderItems} WHERE ${orderItems.orderId} = ${orders.id})`.mapWith(
            Number,
          ),
      })
      .from(orders)
      .where(where)
      .orderBy(desc(orders.createdAt))
      .limit(PAGE_SIZE)
      .offset(params.offset),
    db.select({ n: count() }).from(orders).where(where),
  ]);
  return { rows, total: total?.n ?? 0, params };
}

/** Webhook payload fields safe to show staff (no card data beyond what Paymob already masks). */
const SAFE_EVENT_FIELDS = [
  "success",
  "pending",
  "is_refunded",
  "is_voided",
  "amount_cents",
  "currency",
  "id",
] as const;

function safePayload(payload: unknown): Record<string, unknown> {
  const obj = (payload as { obj?: Record<string, unknown> } | null)?.obj ?? {};
  return Object.fromEntries(SAFE_EVENT_FIELDS.filter((k) => k in obj).map((k) => [k, obj[k]]));
}

export async function getOrderDetail(id: string) {
  const [order] = await db
    .select({ order: orders, customerRole: user.role })
    .from(orders)
    .leftJoin(user, eq(user.id, orders.userId))
    .where(eq(orders.id, id))
    .limit(1);
  if (!order) return null;
  const [items, grants, paymentRows, events, orderBookings, history] = await Promise.all([
    db.select().from(orderItems).where(eq(orderItems.orderId, id)),
    db
      .select({
        id: downloadGrants.id,
        orderItemId: downloadGrants.orderItemId,
        filename: productFiles.filename,
        version: productFiles.version,
        downloadsUsed: downloadGrants.downloadsUsed,
        maxDownloads: downloadGrants.maxDownloads,
        expiresAt: downloadGrants.expiresAt,
      })
      .from(downloadGrants)
      .innerJoin(orderItems, eq(orderItems.id, downloadGrants.orderItemId))
      .innerJoin(productFiles, eq(productFiles.id, downloadGrants.productFileId))
      .where(eq(orderItems.orderId, id))
      .orderBy(asc(productFiles.filename)),
    db.select().from(payments).where(eq(payments.orderId, id)).orderBy(desc(payments.createdAt)),
    db
      .select({
        id: paymentEvents.id,
        eventType: paymentEvents.eventType,
        hmacValid: paymentEvents.hmacValid,
        error: paymentEvents.error,
        receivedAt: paymentEvents.receivedAt,
        payload: paymentEvents.payload,
      })
      .from(paymentEvents)
      .where(eq(paymentEvents.orderId, id))
      .orderBy(desc(paymentEvents.receivedAt)),
    db
      .select({
        id: bookings.id,
        status: bookings.status,
        topic: bookings.topic,
        startsAt: consultationSlots.startsAt,
      })
      .from(bookings)
      .innerJoin(consultationSlots, eq(consultationSlots.id, bookings.slotId))
      .where(eq(bookings.orderId, id)),
    db
      .select({
        id: auditLog.id,
        action: auditLog.action,
        reason: auditLog.reason,
        createdAt: auditLog.createdAt,
        actor: user.name,
      })
      .from(auditLog)
      .leftJoin(user, eq(user.id, auditLog.actorId))
      .where(and(eq(auditLog.entity, "order"), eq(auditLog.entityId, id)))
      .orderBy(desc(auditLog.createdAt)),
  ]);
  return {
    ...order.order,
    customerRole: order.customerRole,
    items,
    grants,
    payments: paymentRows,
    events: events.map(({ payload, ...e }) => ({ ...e, summary: safePayload(payload) })),
    bookings: orderBookings,
    history,
  };
}

export type OrderDetail = NonNullable<Awaited<ReturnType<typeof getOrderDetail>>>;

// ── Customers ──

const lifetime = sql<number>`COALESCE((SELECT SUM(${orders.total}) FROM ${orders} WHERE ${orders.userId} = ${user.id} AND ${orders.status} = 'paid'), 0)`;
const orderCount = sql<number>`(SELECT COUNT(*) FROM ${orders} WHERE ${orders.userId} = ${user.id} AND ${orders.status} = 'paid')`;

export async function listCustomers(raw: Record<string, string | string[] | undefined>) {
  const params = parseList(raw);
  const where: SQL[] = [eq(user.role, "customer")];
  if (params.q) {
    const term = likeTerm(params.q);
    where.push(or(like(user.email, term), like(user.name, term))!);
  }
  const filter = and(...where);
  const [rows, [total]] = await Promise.all([
    db
      .select({
        id: user.id,
        name: user.name,
        email: user.email,
        createdAt: user.createdAt,
        orders: orderCount.mapWith(Number),
        lifetime: lifetime.mapWith(Number),
      })
      .from(user)
      .where(filter)
      .orderBy(desc(user.createdAt))
      .limit(PAGE_SIZE)
      .offset(params.offset),
    db.select({ n: count() }).from(user).where(filter),
  ]);
  return { rows, total: total?.n ?? 0, params };
}

export async function getCustomer(id: string) {
  const [customer] = await db
    .select({
      id: user.id,
      name: user.name,
      email: user.email,
      emailVerified: user.emailVerified,
      createdAt: user.createdAt,
      role: user.role,
      lifetime: lifetime.mapWith(Number),
    })
    .from(user)
    .where(and(eq(user.id, id), eq(user.role, "customer")))
    .limit(1);
  if (!customer) return null;
  const history = await db
    .select({
      id: orders.id,
      number: orders.number,
      total: orders.total,
      status: orders.status,
      createdAt: orders.createdAt,
    })
    .from(orders)
    .where(or(eq(orders.userId, id), eq(orders.email, customer.email)))
    .orderBy(desc(orders.createdAt))
    .limit(100);
  return { ...customer, history };
}
