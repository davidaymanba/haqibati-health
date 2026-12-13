import { getTranslations } from "next-intl/server";

import { ADMIN_NAV } from "@/lib/admin/nav";
import { requireStaff } from "@/lib/auth/guards";
import { can } from "@/lib/auth/permissions";
import { BRAND } from "@/lib/brand";

import { AdminSignOutButton } from "../sign-out-button";
import { ThemeToggle } from "../ui/theme";
import { LeaveGuard } from "../ui/unsaved";
import { CommandPalette } from "./command-palette";
import { MobileNav } from "./mobile-nav";
import { type NavItem, SidebarNav } from "./sidebar-nav";

async function navFor() {
  const { session, role } = await requireStaff();
  const items: NavItem[] = ADMIN_NAV.filter((i) => can(role, i.permission)).map(
    ({ key, href, icon }) => ({ key, href, icon }),
  );
  return { items, session, role };
}

export async function AdminSidebar() {
  const { items } = await navFor();
  return (
    <aside className="sticky top-0 hidden h-dvh w-60 shrink-0 overflow-y-auto border-e border-line bg-surface p-4 lg:block">
      <p className="mb-6 px-3 font-bold">{BRAND.ar}</p>
      <SidebarNav items={items} />
    </aside>
  );
}

export async function AdminTopbar() {
  const { items, session, role } = await navFor();
  const t = await getTranslations({ locale: "ar", namespace: "Admin" });
  return (
    <>
      <MobileNav items={items} />
      <CommandPalette items={items} role={role} />
      <LeaveGuard />
      <div className="ms-auto flex items-center gap-3">
        <ThemeToggle />
        <span className="hidden text-sm text-muted sm:inline">
          {session.user.name} · {t(`roles.${role}`)}
        </span>
        <AdminSignOutButton />
      </div>
    </>
  );
}
