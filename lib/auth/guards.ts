import "server-only";

import { headers } from "next/headers";
import { connection } from "next/server";
import { redirect } from "next/navigation";
import { cache } from "react";

import { type Locale } from "@/i18n/routing";

import { ADMIN_REDIRECTS, evaluateStaffAccess } from "./access";
import { auth } from "./auth";
import type { Permission } from "./permissions";
import { parseRole } from "./roles";

/** One session lookup per request. */
export const getSession = cache(async () => auth.api.getSession({ headers: await headers() }));

/** For customer pages: redirects to sign-in when signed out. */
export async function requireSession(locale: Locale) {
  await connection(); // per-user page: never prerendered, not even for a runtime prefetch
  const session = await getSession();
  if (!session) redirect(`/${locale}/auth/sign-in`);
  return session;
}

/** For /admin pages and layouts. Redirects on any denial. */
export async function requireStaff(
  options: { permission?: Permission; allowWithout2fa?: boolean } = {},
) {
  const session = await getSession();
  const access = evaluateStaffAccess(session, options);
  if (!access.ok) {
    if (access.reason === "expired") {
      await auth.api.signOut({ headers: await headers() });
    }
    redirect(ADMIN_REDIRECTS[access.reason]);
  }
  // evaluateStaffAccess returned ok, so the session exists.
  return { session: session!, role: access.role };
}

export class AccessDeniedError extends Error {
  constructor(public readonly reason: string) {
    super(`Access denied: ${reason}`);
  }
}

/** For server actions: throws instead of redirecting. Call at the top of every admin action. */
export async function assertStaff(permission: Permission) {
  const session = await getSession();
  const access = evaluateStaffAccess(session, { permission });
  if (!access.ok) throw new AccessDeniedError(access.reason);
  return { session: session!, role: parseRole(session!.user.role) };
}
