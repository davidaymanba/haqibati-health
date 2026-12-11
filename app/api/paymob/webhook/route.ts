import { after } from "next/server";

import { deliverOutbox } from "@/lib/email/outbox";
import { paymobConfig } from "@/lib/paymob/config";
import { handleProcessedCallback } from "@/lib/paymob/webhook";

/**
 * Paymob transaction processed callback (POST JSON, `?hmac=` in the query). The source of truth
 * for payments (§7.2). Non-2xx makes Paymob retry, so only real failures return 5xx.
 */
export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return Response.json({ ok: false }, { status: 400 });
  }
  const hmac = new URL(request.url).searchParams.get("hmac");
  try {
    const outcome = await handleProcessedCallback(body, hmac, paymobConfig().hmacSecret);
    if (outcome.outboxIds.length > 0) after(() => deliverOutbox({ ids: outcome.outboxIds }));
    return Response.json(
      { ok: outcome.status < 300, result: outcome.result },
      { status: outcome.status },
    );
  } catch (error) {
    console.error("[paymob] webhook processing failed", error);
    return Response.json({ ok: false }, { status: 500 });
  }
}
