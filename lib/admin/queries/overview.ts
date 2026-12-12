import "server-only";

import {
  and,
  asc,
  count,
  desc,
  eq,
  gte,
  inArray,
  isNull,
  or,
  sql,
  sum as sqlSum,
} from "drizzle-orm";
import { alias } from "drizzle-orm/mysql-core";

import { db } from "@/db";
import {
  bookings,
  consultationSlots,
  orderItems,
  orders,
  productFiles,
  products,
} from "@/db/schema";
import { addDays, riyadhDay, riyadhToUtc } from "@/lib/booking/time";

import { type DayTotal, conversionRate, dailySeries, pulse, sum } from "../metrics";

/** Riyadh calendar day of a UTC datetime column (fixed +3, no DST). */
const riyadhDate = (col: unknown) => sql<string>`DATE_FORMAT(${col} + INTERVAL 3 HOUR, '%Y-%m-%d')`;

const paid = eq(orders.status, "paid");

export async function revenueOverview(now: Date) {
  const today = riyadhDay(now);
  const since = riyadhToUtc(addDays(today, -59), 0);

  const [rows, [allTime], [freeBuyers], [converted]] = await Promise.all([
    db
      .select({ day: riyadhDate(orders.paidAt), total: sqlSum(orders.total).mapWith(Number) })
      .from(orders)
      .where(and(paid, gte(orders.paidAt, since)))
      .groupBy(riyadhDate(orders.paidAt)),
    db
      .select({ total: sqlSum(orders.total).mapWith(Number), orders: count() })
      .from(orders)
      .where(paid),
    db
      .select({ n: sql<number>`COUNT(DISTINCT ${orders.email})`.mapWith(Number) })
      .from(orders)
      .where(and(paid, eq(orders.total, 0))),
    convertedBuyers(),
  ]);

  const series = dailySeries(rows as DayTotal[], today, 60);
  const current = series.slice(30);
  const previous = series.slice(0, 30);
  const last7 = series.slice(-7);

  return {
    today: series.at(-1)?.total ?? 0,
    week: sum(last7),
    month: sum(current),
    allTime: allTime?.total ?? 0,
    paidOrders: allTime?.orders ?? 0,
    series: current,
    pulse: pulse(sum(current), sum(previous)),
    conversion: conversionRate(freeBuyers?.n ?? 0, converted?.n ?? 0),
  };
}

/** Buyers who placed a free order and later paid for something. */
function convertedBuyers() {
  const later = alias(orders, "later");
  return db
    .select({ n: sql<number>`COUNT(DISTINCT ${orders.email})`.mapWith(Number) })
    .from(orders)
    .innerJoin(
      later,
      and(
        eq(later.email, orders.email),
        eq(later.status, "paid"),
        sql`${later.total} > 0`,
        sql`${later.createdAt} > ${orders.createdAt}`,
      ),
    )
    .where(and(paid, eq(orders.total, 0)));
}

export async function ordersThisMonth(now: Date) {
  const since = riyadhToUtc(addDays(riyadhDay(now), -29), 0);
  const [row] = await db
    .select({ n: count() })
    .from(orders)
    .where(and(paid, gte(orders.paidAt, since)));
  return row?.n ?? 0;
}

export async function topProducts(now: Date, limit = 5) {
  const since = riyadhToUtc(addDays(riyadhDay(now), -29), 0);
  return db
    .select({
      productId: orderItems.productId,
      title: orderItems.titleSnapshotAr,
      sold: sql<number>`SUM(${orderItems.qty})`.mapWith(Number),
      revenue: sql<number>`SUM(${orderItems.priceSnapshot} * ${orderItems.qty})`.mapWith(Number),
    })
    .from(orderItems)
    .innerJoin(orders, eq(orders.id, orderItems.orderId))
    .where(and(paid, gte(orders.paidAt, since)))
    .groupBy(orderItems.productId, orderItems.titleSnapshotAr)
    .orderBy(
      desc(sql`SUM(${orderItems.priceSnapshot} * ${orderItems.qty})`),
      desc(sql`SUM(${orderItems.qty})`),
    )
    .limit(limit);
}

export async function upcomingBookings(now: Date, limit = 5) {
  return db
    .select({
      id: bookings.id,
      startsAt: consultationSlots.startsAt,
      topic: bookings.topic,
      name: orders.name,
      meetingLink: bookings.meetingLink,
    })
    .from(bookings)
    .innerJoin(consultationSlots, eq(consultationSlots.id, bookings.slotId))
    .leftJoin(orders, eq(orders.id, bookings.orderId))
    .where(and(eq(bookings.status, "confirmed"), gte(consultationSlots.startsAt, now)))
    .orderBy(asc(consultationSlots.startsAt))
    .limit(limit);
}

export async function recentOrders(limit = 8) {
  return db
    .select({
      id: orders.id,
      number: orders.number,
      name: orders.name,
      total: orders.total,
      status: orders.status,
      createdAt: orders.createdAt,
    })
    .from(orders)
    .where(inArray(orders.status, ["paid", "pending", "failed", "refunded"]))
    .orderBy(desc(orders.createdAt))
    .limit(limit);
}

/** The editor's overview: catalogue health only, no money (§8: editors see no orders data). */
export async function catalogHealth() {
  const missingEn = or(isNull(products.titleEn), eq(products.titleEn, ""));
  const paidDigital = and(
    inArray(products.type, ["kit", "file"]),
    sql`${products.regularPrice} > 0`,
    sql`NOT EXISTS (SELECT 1 FROM ${productFiles} WHERE ${productFiles.productId} = ${products.id})`,
  );
  const [[drafts], [missing], [withoutFiles], [published]] = await Promise.all([
    db.select({ n: count() }).from(products).where(eq(products.status, "draft")),
    db.select({ n: count() }).from(products).where(missingEn),
    db.select({ n: count() }).from(products).where(paidDigital),
    db.select({ n: count() }).from(products).where(eq(products.status, "published")),
  ]);
  return {
    drafts: drafts?.n ?? 0,
    missingTranslation: missing?.n ?? 0,
    withoutFiles: withoutFiles?.n ?? 0,
    published: published?.n ?? 0,
  };
}
