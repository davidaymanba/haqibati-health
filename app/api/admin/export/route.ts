import { desc, eq, like, or, type SQL, and } from "drizzle-orm";

import { db } from "@/db";
import { leads, orders } from "@/db/schema";
import { csvRow, CSV_BOM } from "@/lib/admin/csv";
import { firstValues, likeTerm } from "@/lib/admin/pagination";
import { orderFilters, orderWhere } from "@/lib/admin/queries/orders";
import { AccessDeniedError, assertStaff } from "@/lib/auth/guards";
import { halalasToDecimal } from "@/lib/money";

/**
 * CSV exports (§8 Orders, Leads), with the same filters as the screen. Rows are streamed in
 * batches so a large export never sits in memory. Headers are English column names (they are
 * machine-read), values are as stored.
 */
const BATCH = 500;

function stream(
  header: string[],
  fetchBatch: (offset: number) => Promise<(string | number | null | Date)[][]>,
) {
  const encoder = new TextEncoder();
  let offset = 0;
  let started = false;
  return new ReadableStream<Uint8Array>({
    async pull(controller) {
      if (!started) {
        started = true;
        controller.enqueue(encoder.encode(CSV_BOM + csvRow(header)));
      }
      const rows = await fetchBatch(offset);
      offset += rows.length;
      if (rows.length > 0) controller.enqueue(encoder.encode(rows.map(csvRow).join("")));
      if (rows.length < BATCH) controller.close();
    },
  });
}

export async function GET(request: Request) {
  const url = new URL(request.url);
  const kind = url.searchParams.get("kind");
  const permission = kind === "orders" ? "orders:manage" : kind === "leads" ? "leads:view" : null;
  if (!permission) return new Response(null, { status: 404 });
  try {
    await assertStaff(permission);
  } catch (error) {
    if (error instanceof AccessDeniedError) return new Response(null, { status: 403 });
    throw error;
  }
  const params = firstValues(Object.fromEntries(url.searchParams));
  const stamp = new Date().toISOString().slice(0, 10);

  let body: ReadableStream<Uint8Array>;
  if (kind === "orders") {
    const filters = { ...orderFilters.parse(params), q: params.q?.trim() || undefined };
    const where = orderWhere(filters);
    body = stream(
      [
        "number",
        "created_at",
        "status",
        "name",
        "email",
        "phone",
        "locale",
        "subtotal_sar",
        "discount_sar",
        "total_sar",
        "paid_at",
        "flag",
      ],
      async (offset) =>
        (
          await db
            .select()
            .from(orders)
            .where(where)
            .orderBy(desc(orders.createdAt))
            .limit(BATCH)
            .offset(offset)
        ).map((o) => [
          o.number,
          o.createdAt,
          o.status,
          o.name,
          o.email,
          o.phone,
          o.locale,
          halalasToDecimal(o.subtotal),
          halalasToDecimal(o.discount),
          halalasToDecimal(o.total),
          o.paidAt,
          o.flag,
        ]),
    );
  } else {
    const where: SQL[] = [];
    if (params.q)
      where.push(or(like(leads.email, likeTerm(params.q)), like(leads.name, likeTerm(params.q)))!);
    if (params.source) where.push(eq(leads.source, params.source));
    const filter = where.length ? and(...where) : undefined;
    body = stream(
      ["created_at", "email", "name", "phone", "source", "locale", "marketing_consent"],
      async (offset) =>
        (
          await db
            .select()
            .from(leads)
            .where(filter)
            .orderBy(desc(leads.createdAt))
            .limit(BATCH)
            .offset(offset)
        ).map((l) => [
          l.createdAt,
          l.email,
          l.name,
          l.phone,
          l.source,
          l.locale,
          l.marketingConsent ? "yes" : "no",
        ]),
    );
  }
  return new Response(body, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="${kind}-${stamp}.csv"`,
      "Cache-Control": "no-store",
    },
  });
}
