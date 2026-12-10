import { eq, sql } from "drizzle-orm";

import { db } from "@/db";
import { redirects } from "@/db/schema";

import { buildRedirectTable, type RedirectTable } from "./match";

/**
 * The redirects table, held in memory per server process (proxy.ts runs on every request and
 * `use cache` does not apply there). Refreshed at most every TTL_MS; a stale table keeps
 * serving while the refresh runs, and a failed refresh keeps the last good table.
 */
export const REDIRECTS_TTL_MS = 60_000;

type State = { table: RedirectTable; loadedAt: number; loading: Promise<RedirectTable> | null };
const state: State = { table: new Map(), loadedAt: 0, loading: null };

async function load(): Promise<RedirectTable> {
  try {
    const rows = await db
      .select({
        id: redirects.id,
        fromPath: redirects.fromPath,
        toPath: redirects.toPath,
        code: redirects.code,
      })
      .from(redirects);
    state.table = buildRedirectTable(rows);
  } catch (error) {
    console.error("[redirects] load failed, keeping the previous table", error);
  } finally {
    // Also on failure: retry after another TTL rather than on every request.
    state.loadedAt = Date.now();
    state.loading = null;
  }
  return state.table;
}

export async function getRedirectTable(now = Date.now()): Promise<RedirectTable> {
  if (state.loadedAt !== 0 && now - state.loadedAt < REDIRECTS_TTL_MS) return state.table;
  const first = state.loadedAt === 0;
  state.loading ??= load();
  // The first load is awaited; later refreshes run in the background (stale-while-revalidate).
  return first ? state.loading : state.table;
}

/** Drops the cached table: the next request reloads it (tests; the admin in Phase 5). */
export function invalidateRedirects(): void {
  state.loadedAt = 0;
}

/** Counts a hit without delaying the response. */
export function recordRedirectHit(id: string): void {
  void db
    .update(redirects)
    .set({ hits: sql`${redirects.hits} + 1` })
    .where(eq(redirects.id, id))
    .catch((error: unknown) => console.error("[redirects] hit count failed", error));
}
