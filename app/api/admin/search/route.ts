import { and, desc, eq, like, or } from "drizzle-orm";
import { NextResponse } from "next/server";

import { db } from "@/db";
import { orders, products, user } from "@/db/schema";
import { likeTerm } from "@/lib/admin/pagination";
import type { SearchHit } from "@/lib/admin/search-types";
import { AccessDeniedError, assertStaff } from "@/lib/auth/guards";
import { can } from "@/lib/auth/permissions";

/** Command-palette search. Each kind is searched only when the role may see it. */
export async function GET(request: Request) {
  let role;
  try {
    ({ role } = await assertStaff("dashboard:view"));
  } catch (error) {
    if (error instanceof AccessDeniedError) return NextResponse.json({ hits: [] }, { status: 403 });
    throw error;
  }
  const q = new URL(request.url).searchParams.get("q")?.trim().slice(0, 100) ?? "";
  if (q.length < 2) return NextResponse.json({ hits: [] });
  const term = likeTerm(q);
  const hits: SearchHit[] = [];

  if (can(role, "products:manage")) {
    const rows = await db
      .select({ id: products.id, slug: products.slug, titleAr: products.titleAr })
      .from(products)
      .where(
        or(like(products.titleAr, term), like(products.titleEn, term), like(products.slug, term)),
      )
      .orderBy(desc(products.updatedAt))
      .limit(6);
    hits.push(
      ...rows.map((r) => ({
        kind: "product" as const,
        title: r.titleAr,
        subtitle: r.slug,
        href: `/admin/products/${r.id}`,
      })),
    );
  }
  if (can(role, "orders:manage")) {
    const rows = await db
      .select({ id: orders.id, number: orders.number, email: orders.email })
      .from(orders)
      .where(or(like(orders.number, term), like(orders.email, term), like(orders.name, term)))
      .orderBy(desc(orders.createdAt))
      .limit(6);
    hits.push(
      ...rows.map((r) => ({
        kind: "order" as const,
        title: r.number,
        subtitle: r.email,
        href: `/admin/orders/${r.id}`,
      })),
    );
  }
  if (can(role, "customers:manage")) {
    const rows = await db
      .select({ id: user.id, name: user.name, email: user.email })
      .from(user)
      .where(and(eq(user.role, "customer"), or(like(user.email, term), like(user.name, term))))
      .orderBy(desc(user.createdAt))
      .limit(6);
    hits.push(
      ...rows.map((r) => ({
        kind: "customer" as const,
        title: r.name || r.email,
        subtitle: r.email,
        href: `/admin/customers/${r.id}`,
      })),
    );
  }
  return NextResponse.json({ hits }, { headers: { "Cache-Control": "no-store" } });
}
