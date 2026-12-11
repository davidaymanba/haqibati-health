import "server-only";

import { and, eq, inArray, lte, sql } from "drizzle-orm";

import { db } from "@/db";
import { emailOutbox } from "@/db/schema";
import { affectedRows, type Executor } from "@/db/tx";

import { type EmailMessage, sendEmail } from "./send";

/**
 * Transactional outbox for emails that must not be lost (§7.6). `enqueueEmail` runs inside the
 * transaction that causes the email; `deliverOutbox` sends after commit (from `after()`), and
 * /api/cron/cleanup retries what failed.
 */

export const MAX_ATTEMPTS = 6;
/** Backoff before attempt n+1 (also the window in which a crashed send is retried). */
const BACKOFF_MS = [60_000, 5 * 60_000, 30 * 60_000, 2 * 3600_000, 6 * 3600_000, 24 * 3600_000];

export async function enqueueEmail(
  ex: Executor,
  email: { kind: string; dedupeKey: string; message: EmailMessage },
): Promise<string> {
  const id = crypto.randomUUID();
  await ex
    .insert(emailOutbox)
    .ignore() // dedupeKey: the same email is never queued twice
    .values({ id, kind: email.kind, dedupeKey: email.dedupeKey, payload: email.message });
  const [row] = await ex
    .select({ id: emailOutbox.id })
    .from(emailOutbox)
    .where(eq(emailOutbox.dedupeKey, email.dedupeKey))
    .limit(1);
  return row?.id ?? id;
}

/**
 * Sends due emails (all, or only `ids`). Each row is claimed with a compare-and-set that bumps
 * `attempts` and pushes `nextAttemptAt`, so two workers never send the same row at once.
 */
export async function deliverOutbox(
  options: { ids?: string[]; limit?: number; now?: Date } = {},
): Promise<{ sent: number; failed: number }> {
  const now = options.now ?? new Date();
  if (options.ids && options.ids.length === 0) return { sent: 0, failed: 0 };
  const due = await db
    .select()
    .from(emailOutbox)
    .where(
      and(
        eq(emailOutbox.status, "pending"),
        lte(emailOutbox.nextAttemptAt, now),
        options.ids ? inArray(emailOutbox.id, options.ids) : undefined,
      ),
    )
    .limit(options.limit ?? 50);

  let sent = 0;
  let failed = 0;
  for (const row of due) {
    const backoff = BACKOFF_MS[Math.min(row.attempts, BACKOFF_MS.length - 1)]!;
    const claimed = affectedRows(
      await db
        .update(emailOutbox)
        .set({
          attempts: sql`${emailOutbox.attempts} + 1`,
          nextAttemptAt: new Date(now.getTime() + backoff),
        })
        .where(
          and(
            eq(emailOutbox.id, row.id),
            eq(emailOutbox.status, "pending"),
            eq(emailOutbox.attempts, row.attempts),
          ),
        ),
    );
    if (claimed === 0) continue;
    try {
      await sendEmail(row.payload, { idempotencyKey: `outbox-${row.id}` });
      await db
        .update(emailOutbox)
        .set({ status: "sent", sentAt: new Date(), lastError: null })
        .where(eq(emailOutbox.id, row.id));
      sent += 1;
    } catch (error) {
      failed += 1;
      const message = error instanceof Error ? error.message : String(error);
      console.error(`[outbox] ${row.kind} ${row.id} failed (attempt ${row.attempts + 1})`, message);
      await db
        .update(emailOutbox)
        .set({
          lastError: message.slice(0, 1000),
          status: row.attempts + 1 >= MAX_ATTEMPTS ? "failed" : "pending",
        })
        .where(eq(emailOutbox.id, row.id));
    }
  }
  return { sent, failed };
}
