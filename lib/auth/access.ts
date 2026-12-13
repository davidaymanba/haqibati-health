import { can, type Permission } from "./permissions";
import { isStaff, parseRole, type Role, STAFF_SESSION_MAX_AGE_MS } from "./roles";

/** The subset of a Better Auth session the access rules need. Kept minimal so it is easy to test. */
export type SessionLike = {
  user: {
    id: string;
    role?: string | null;
    twoFactorEnabled?: boolean | null;
    banned?: boolean | null;
  };
  session: { createdAt: Date | string };
};

export type StaffAccess =
  | { ok: true; role: Role }
  | { ok: false; reason: "unauthenticated" | "not-staff" | "expired" | "needs-2fa" | "forbidden" };

/**
 * Pure access decision for /admin. Order matters:
 * signed in → staff → session younger than 12h → 2FA enabled → permission.
 */
export function evaluateStaffAccess(
  session: SessionLike | null,
  options: { permission?: Permission; allowWithout2fa?: boolean; now?: Date } = {},
): StaffAccess {
  if (!session) return { ok: false, reason: "unauthenticated" };
  const role = parseRole(session.user.role);
  if (!isStaff(role)) return { ok: false, reason: "not-staff" };
  // Suspension also deletes sessions; this covers any session created in between.
  if (session.user.banned) return { ok: false, reason: "not-staff" };

  const now = options.now ?? new Date();
  const age = now.getTime() - new Date(session.session.createdAt).getTime();
  if (age > STAFF_SESSION_MAX_AGE_MS) return { ok: false, reason: "expired" };

  if (!session.user.twoFactorEnabled && !options.allowWithout2fa) {
    return { ok: false, reason: "needs-2fa" };
  }
  if (options.permission && !can(role, options.permission)) {
    return { ok: false, reason: "forbidden" };
  }
  return { ok: true, role };
}

/** Where /admin pages send the user for each denial. */
export const ADMIN_REDIRECTS: Record<Exclude<StaffAccess, { ok: true }>["reason"], string> = {
  unauthenticated: "/admin/login",
  "not-staff": "/admin/login?error=forbidden",
  expired: "/admin/login?error=expired",
  "needs-2fa": "/admin/2fa/setup",
  forbidden: "/admin?error=forbidden",
};
