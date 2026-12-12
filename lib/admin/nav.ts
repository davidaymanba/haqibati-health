import type { Permission } from "@/lib/auth/permissions";

/** Sidebar and command-palette entries. Only those the role can use are shown (lib/auth/permissions). */
export const ADMIN_NAV = [
  { key: "overview", href: "/admin", permission: "dashboard:view", icon: "activity" },
  { key: "products", href: "/admin/products", permission: "products:manage", icon: "package" },
  {
    key: "categories",
    href: "/admin/categories",
    permission: "categories:manage",
    icon: "folders",
  },
  { key: "orders", href: "/admin/orders", permission: "orders:manage", icon: "receipt" },
  { key: "customers", href: "/admin/customers", permission: "customers:manage", icon: "users" },
  { key: "bookings", href: "/admin/bookings", permission: "bookings:manage", icon: "calendar" },
  { key: "coupons", href: "/admin/coupons", permission: "coupons:manage", icon: "ticket" },
  { key: "content", href: "/admin/content", permission: "content:manage", icon: "file-text" },
  { key: "leads", href: "/admin/leads", permission: "leads:view", icon: "inbox" },
  {
    key: "redirects",
    href: "/admin/redirects",
    permission: "redirects:manage",
    icon: "corner-down-left",
  },
  { key: "settings", href: "/admin/settings", permission: "settings:manage", icon: "settings" },
  { key: "team", href: "/admin/team", permission: "team:manage", icon: "shield" },
  { key: "audit", href: "/admin/audit", permission: "audit:view", icon: "history" },
] as const satisfies readonly { key: string; href: string; permission: Permission; icon: string }[];

export type AdminNavKey = (typeof ADMIN_NAV)[number]["key"];
export type AdminNavIcon = (typeof ADMIN_NAV)[number]["icon"];
