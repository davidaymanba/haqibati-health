import { connection } from "next/server";

/** Uptime check endpoint (PROJECT_BRIEF §11). DB checks are added in Phase 1. */
export async function GET() {
  await connection(); // always evaluate at request time, never prerender
  return Response.json(
    { status: "ok", time: new Date().toISOString() },
    { headers: { "Cache-Control": "no-store" } },
  );
}
