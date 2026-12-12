"use client";

import { Menu } from "lucide-react";
import { useTranslations } from "next-intl";
import { useState } from "react";

import { Dialog } from "../ui/dialog";
import { type NavItem, SidebarNav } from "./sidebar-nav";

export function MobileNav({ items }: { items: NavItem[] }) {
  const t = useTranslations("Admin");
  const [open, setOpen] = useState(false);
  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-label={t("menu")}
        className="rounded-md p-2 text-muted hover:bg-surface-2 hover:text-foreground lg:hidden"
      >
        <Menu aria-hidden className="size-5" />
      </button>
      <Dialog open={open} onClose={() => setOpen(false)} title={t("menu")}>
        <SidebarNav items={items} onNavigate={() => setOpen(false)} />
      </Dialog>
    </>
  );
}
