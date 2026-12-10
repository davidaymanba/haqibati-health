import { sql } from "drizzle-orm";
import { connection, NextResponse } from "next/server";

import { db } from "@/db";

const DB_TIMEOUT_MS = 2000;

/**
 * Liveness + database check for the uptime monitor and deploys (Phase 7).
 * 200 {status:"ok"} or 503 {status:"degraded"}; reveals nothing about versions or config.
 */
export async function GET() {
  await connection(); // always at request time, never prerendered

  let dbOk = false;
  try {
    await Promise.race([
      db.execute(sql`select 1`),
      new Promise((_, reject) => setTimeout(() => reject(new Error("timeout")), DB_TIMEOUT_MS)),
    ]);
    dbOk = true;
  } catch (error) {
    console.error("[health] database check failed", error);
  }

  return NextResponse.json(
    { status: dbOk ? "ok" : "degraded", db: dbOk ? "ok" : "down" },
    { status: dbOk ? 200 : 503, headers: { "Cache-Control": "no-store" } },
  );
}
