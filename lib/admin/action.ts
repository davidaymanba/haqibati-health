import "server-only";

import { headers } from "next/headers";
import { unstable_rethrow } from "next/navigation";
import { z } from "zod";

import { AccessDeniedError, assertStaff } from "@/lib/auth/guards";
import type { Permission } from "@/lib/auth/permissions";
import type { Role } from "@/lib/auth/roles";
import { clientIp } from "@/lib/rate-limit";

/**
 * Every admin server action is built with `adminAction`, so none can skip the checks:
 * staff session + 2FA + permission (assertStaff) → Zod → handler. Handlers write the audit log
 * (lib/admin/audit.ts) in their own transaction and call updateTag for the data they change.
 */
export type ActionResult<T = undefined> =
  | { ok: true; data: T }
  | { ok: false; error: AdminErrorCode; fieldErrors?: Record<string, string[]> };

/** Error codes the UI translates with `Admin.errors.<code>`. */
export const ADMIN_ERROR_CODES = [
  "forbidden",
  "invalid",
  "notFound",
  "conflict",
  "slugTaken",
  "inUse",
  "alreadyDone",
  "slotTaken",
  "lastOwner",
  "selfChange",
  "tooManyRequests",
  "generic",
] as const;
export type AdminErrorCode = (typeof ADMIN_ERROR_CODES)[number];

/** Throw from a handler to return a known error (rolls back the surrounding transaction). */
export class AdminError extends Error {
  constructor(
    public readonly code: AdminErrorCode,
    public readonly fieldErrors?: Record<string, string[]>,
  ) {
    super(code);
  }
}

export type AdminContext = { userId: string; role: Role; ip: string | null };

export function adminAction<S extends z.ZodType, R>(
  permission: Permission,
  schema: S,
  handler: (input: z.output<S>, ctx: AdminContext) => Promise<R>,
): (input: z.input<S>) => Promise<ActionResult<R>> {
  return async (input) => {
    try {
      const { session, role } = await assertStaff(permission);
      const parsed = schema.safeParse(input);
      if (!parsed.success) {
        return { ok: false, error: "invalid", fieldErrors: fieldErrorsOf(parsed.error) };
      }
      const ctx: AdminContext = {
        userId: session.user.id,
        role,
        ip: clientIp(await headers()),
      };
      return { ok: true, data: await handler(parsed.data, ctx) };
    } catch (error) {
      unstable_rethrow(error); // redirect(), notFound() and dynamic-rendering signals pass through
      if (error instanceof AccessDeniedError) return { ok: false, error: "forbidden" };
      if (error instanceof AdminError) {
        return { ok: false, error: error.code, fieldErrors: error.fieldErrors };
      }
      console.error("[admin action]", error);
      return { ok: false, error: "generic" };
    }
  };
}

/** Zod issues keyed by their full path ("titleAr", "items.2.qAr"), so list rows can show them. */
export function fieldErrorsOf(error: z.ZodError): Record<string, string[]> {
  const out: Record<string, string[]> = {};
  for (const issue of error.issues) {
    const key = issue.path.map(String).join(".") || "_";
    (out[key] ??= []).push(issue.message);
  }
  return out;
}
