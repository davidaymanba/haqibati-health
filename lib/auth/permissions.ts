import type { Role } from "./roles";

/**
 * Admin permission matrix (PROJECT_BRIEF §8).
 * owner: everything. admin: everything except team & payment settings. editor: products/content only.
 * customer: nothing in /admin.
 */
export const PERMISSIONS = [
  "dashboard:view",
  "products:manage",
  "categories:manage",
  "content:manage",
  "orders:manage",
  "customers:manage",
  "bookings:manage",
  "coupons:manage",
  "leads:view",
  "redirects:manage",
  "settings:manage",
  "audit:view",
  "team:manage",
  "payments:manage",
] as const;
export type Permission = (typeof PERMISSIONS)[number];

const EDITOR: readonly Permission[] = [
  "dashboard:view",
  "products:manage",
  "categories:manage",
  "content:manage",
];

const ADMIN: readonly Permission[] = PERMISSIONS.filter(
  (p) => p !== "team:manage" && p !== "payments:manage",
);

const MATRIX: Record<Role, readonly Permission[]> = {
  owner: PERMISSIONS,
  admin: ADMIN,
  editor: EDITOR,
  customer: [],
};

export function can(role: Role, permission: Permission): boolean {
  return MATRIX[role].includes(permission);
}

export function permissionsFor(role: Role): readonly Permission[] {
  return MATRIX[role];
}
