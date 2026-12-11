import { timingSafeEqual } from "node:crypto";

import { runCleanup } from "@/lib/commerce/cleanup";
import { env } from "@/lib/env";

/**
 * POST /api/cron/cleanup with `Authorization: Bearer $CRON_SECRET`. Run every 5 minutes by
 * cron on the VPS (Phase 7). Disabled (404) when CRON_SECRET is not set.
 */
function authorized(header: string | null): boolean {
  if (!env.CRON_SECRET || !header?.startsWith("Bearer ")) return false;
  const given = Buffer.from(header.slice(7));
  const expected = Buffer.from(env.CRON_SECRET);
  return given.length === expected.length && timingSafeEqual(given, expected);
}

export async function POST(request: Request) {
  if (!env.CRON_SECRET) return new Response(null, { status: 404 });
  if (!authorized(request.headers.get("authorization"))) return new Response(null, { status: 401 });
  const result = await runCleanup();
  return Response.json({ ok: true, ...result });
}
