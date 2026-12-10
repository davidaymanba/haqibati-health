import "server-only";

import { randomUUID } from "node:crypto";

import { sql } from "drizzle-orm";

import { db } from "@/db";
import { rateLimit as rateLimitTable } from "@/db/schema";

/**
 * Fixed-window rate limit backed by MySQL (single VPS, several PM2 workers: §11).
 * Shares Better Auth's rate_limit table; site keys are prefixed "site:" so they never collide.
 * One atomic upsert per call: a window that has expired restarts at 1.
 */
export async function rateLimit(
  key: string,
  { limit, windowMs }: { limit: number; windowMs: number },
  now = Date.now(),
): Promise<{ ok: boolean; count: number }> {
  const fullKey = `site:${key}`;
  const expired = now - windowMs;
  await db
    .insert(rateLimitTable)
    .values({ id: randomUUID(), key: fullKey, count: 1, lastRequest: now })
    .onDuplicateKeyUpdate({
      set: {
        // MySQL applies these left to right: `count` still sees the old last_request.
        count: sql`IF(${rateLimitTable.lastRequest} < ${expired}, 1, ${rateLimitTable.count} + 1)`,
        lastRequest: sql`IF(${rateLimitTable.lastRequest} < ${expired}, ${now}, ${rateLimitTable.lastRequest})`,
      },
    });
  const [row] = await db
    .select({ count: rateLimitTable.count })
    .from(rateLimitTable)
    .where(sql`${rateLimitTable.key} = ${fullKey}`)
    .limit(1);
  const count = row?.count ?? 1;
  return { ok: count <= limit, count };
}

/** Client IP from the reverse proxy (Nginx sets X-Forwarded-For / X-Real-IP in Phase 7). */
export function clientIp(headers: Headers): string {
  return (
    headers.get("x-forwarded-for")?.split(",")[0]?.trim() || headers.get("x-real-ip") || "unknown"
  );
}
