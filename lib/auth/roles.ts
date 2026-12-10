/** User roles (PROJECT_BRIEF §6, §8). Stored as a string on the Better Auth `user.role` column. */
export const ROLES = ["owner", "admin", "editor", "customer"] as const;
export type Role = (typeof ROLES)[number];

export const STAFF_ROLES = ["owner", "admin", "editor"] as const satisfies readonly Role[];
export type StaffRole = (typeof STAFF_ROLES)[number];

export const DEFAULT_ROLE: Role = "customer";

/** Better Auth stores multiple roles comma-separated; we use one role per user. Unknown values → customer. */
export function parseRole(value: string | null | undefined): Role {
  const first = value?.split(",")[0]?.trim();
  return (ROLES as readonly string[]).includes(first ?? "") ? (first as Role) : DEFAULT_ROLE;
}

export function isStaff(role: Role): role is StaffRole {
  return (STAFF_ROLES as readonly Role[]).includes(role);
}

/** Staff must have 2FA enabled before reaching any admin screen. */
export function requires2fa(role: Role): boolean {
  return role === "owner" || role === "admin" || role === "editor";
}

/** Absolute lifetime of a staff session, regardless of activity (§8 "session timeout"). */
export const STAFF_SESSION_MAX_AGE_MS = 12 * 60 * 60 * 1000;
