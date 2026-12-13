import "server-only";

import { and, count, desc, eq, like, or, type SQL, sql, sum } from "drizzle-orm";
import { z } from "zod";

import { db } from "@/db";
import { coupons, leads, orders, products, redirects } from "@/db/schema";

import { PAGE_SIZE, likeTerm, parseList } from "../pagination";

type Raw = Record<string, string | string[] | undefined>;

/** Coupons with their paid-order stats (uses, discount given, revenue they brought). */
export async function listCoupons(raw: Raw) {
  const params = parseList(
    raw,
    z.object({ state: z.enum(["active", "inactive"]).optional().catch(undefined) }),
  );
  const where: SQL[] = [];
  if (params.q) where.push(like(coupons.code, likeTerm(params.q.toUpperCase())));
  if (params.state) where.push(eq(coupons.isActive, params.state === "active"));
  const filter = where.length ? and(...where) : undefined;
  const paid = db
    .select({
      couponId: orders.couponId,
      orders: count().as("orders"),
      discount: sum(orders.discount).as("discount"),
      revenue: sum(orders.total).as("revenue"),
    })
    .from(orders)
    .where(eq(orders.status, "paid"))
    .groupBy(orders.couponId)
    .as("paid");
  const [rows, [total]] = await Promise.all([
    db
      .select({
        coupon: coupons,
        orders: paid.orders,
        discount: paid.discount,
        revenue: paid.revenue,
      })
      .from(coupons)
      .leftJoin(paid, eq(paid.couponId, coupons.id))
      .where(filter)
      .orderBy(desc(coupons.createdAt))
      .limit(PAGE_SIZE)
      .offset(params.offset),
    db.select({ n: count() }).from(coupons).where(filter),
  ]);
  const now = Date.now();
  return {
    params,
    total: total?.n ?? 0,
    rows: rows.map((r) => ({
      ...r.coupon,
      expired: r.coupon.endsAt !== null && r.coupon.endsAt.getTime() < now,
      paidOrders: Number(r.orders ?? 0),
      discountGiven: Number(r.discount ?? 0),
      revenue: Number(r.revenue ?? 0),
    })),
  };
}

export async function getCoupon(id: string) {
  const [row] = await db.select().from(coupons).where(eq(coupons.id, id));
  return row ?? null;
}

/** Products a coupon can be limited to (non-archived first, then archived). */
export async function couponProductOptions() {
  return db
    .select({ id: products.id, titleAr: products.titleAr, status: products.status })
    .from(products)
    .where(sql`${products.regularPrice} > 0`)
    .orderBy(products.status, products.titleAr);
}

export async function listLeads(raw: Raw) {
  const params = parseList(
    raw,
    z.object({ source: z.string().trim().max(64).optional().catch(undefined) }),
  );
  const where: SQL[] = [];
  if (params.q)
    where.push(or(like(leads.email, likeTerm(params.q)), like(leads.name, likeTerm(params.q)))!);
  if (params.source) where.push(eq(leads.source, params.source));
  const filter = where.length ? and(...where) : undefined;
  const [rows, [total], sources] = await Promise.all([
    db
      .select()
      .from(leads)
      .where(filter)
      .orderBy(desc(leads.createdAt))
      .limit(PAGE_SIZE)
      .offset(params.offset),
    db.select({ n: count() }).from(leads).where(filter),
    db
      .select({ source: leads.source, n: count() })
      .from(leads)
      .groupBy(leads.source)
      .orderBy(desc(count())),
  ]);
  return { params, rows, total: total?.n ?? 0, sources };
}

export async function listRedirects(raw: Raw) {
  const params = parseList(raw);
  const filter = params.q
    ? or(like(redirects.fromPath, likeTerm(params.q)), like(redirects.toPath, likeTerm(params.q)))
    : undefined;
  const [rows, [total]] = await Promise.all([
    db
      .select()
      .from(redirects)
      .where(filter)
      .orderBy(desc(redirects.updatedAt))
      .limit(PAGE_SIZE)
      .offset(params.offset),
    db.select({ n: count() }).from(redirects).where(filter),
  ]);
  return { params, rows, total: total?.n ?? 0 };
}
