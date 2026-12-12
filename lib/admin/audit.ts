import "server-only";

import { auditLog } from "@/db/schema";
import type { Executor } from "@/db/tx";

import type { AdminContext } from "./action";

/** Keys never written to the audit log, wherever they appear in a diff. */
const SECRET_KEYS = /password|token|secret|hash|key$/i;

export type AuditEntry = {
  action: string; // "product.update", "order.mark_paid", …
  entity: string;
  entityId?: string | null;
  /** What changed: `{ field: [before, after] }` from `diffOf`, or a small summary object. */
  diff?: unknown;
  reason?: string | null;
};

/** Writes one audit row. Call it inside the same transaction as the change. */
export async function audit(tx: Executor, ctx: AdminContext, entry: AuditEntry) {
  await tx.insert(auditLog).values({
    actorId: ctx.userId,
    action: entry.action,
    entity: entry.entity,
    entityId: entry.entityId ?? null,
    diff: entry.diff === undefined ? null : redact(entry.diff),
    reason: entry.reason?.slice(0, 1000) ?? null,
    ip: ctx.ip?.slice(0, 64) ?? null,
  });
}

/** `{ field: [before, after] }` for the fields of `after` whose value changed. */
export function diffOf<T extends Record<string, unknown>>(
  before: Partial<T> | null | undefined,
  after: Partial<T>,
): Record<string, [unknown, unknown]> {
  const out: Record<string, [unknown, unknown]> = {};
  for (const [key, value] of Object.entries(after)) {
    const old = before?.[key];
    if (JSON.stringify(old ?? null) !== JSON.stringify(value ?? null))
      out[key] = [old ?? null, value ?? null];
  }
  return out;
}

export function redact(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(redact);
  if (value && typeof value === "object" && !(value instanceof Date)) {
    return Object.fromEntries(
      Object.entries(value).map(([k, v]) => [k, SECRET_KEYS.test(k) ? "[redacted]" : redact(v)]),
    );
  }
  return value;
}
