"use client";

import { Command } from "cmdk";
import { Plus, Search } from "lucide-react";
import { useTranslations } from "next-intl";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";

import type { Role } from "@/lib/auth/roles";
import type { SearchHit } from "@/lib/admin/search-types";

import { Dialog } from "../ui/dialog";
import { useConfirmLeave } from "../ui/unsaved";
import { NAV_ICONS } from "./nav-icons";
import type { NavItem } from "./sidebar-nav";

const ACTIONS = [
  { key: "newProduct", href: "/admin/products/new", needs: "products" },
  { key: "newCoupon", href: "/admin/coupons?new=1", needs: "coupons" },
] as const;

/**
 * ⌘K / Ctrl+K (§8): jump to any screen the role can open, run a quick action, or find a
 * product, order or customer (server search, scoped to the role's permissions).
 */
export function CommandPalette({ items, role }: { items: NavItem[]; role: Role }) {
  const t = useTranslations("Admin");
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [hits, setHits] = useState<SearchHit[]>([]);
  const confirmLeave = useConfirmLeave();

  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setOpen((o) => !o);
      }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  useEffect(() => {
    const q = query.trim();
    if (q.length < 2) return;
    const controller = new AbortController();
    const timer = setTimeout(async () => {
      try {
        const res = await fetch(`/api/admin/search?q=${encodeURIComponent(q)}`, {
          signal: controller.signal,
        });
        if (res.ok) setHits(((await res.json()) as { hits: SearchHit[] }).hits);
      } catch {
        // Aborted or offline: keep the navigation results.
      }
    }, 200);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [query]);

  function go(href: string) {
    if (!confirmLeave()) return;
    setOpen(false);
    setQuery("");
    router.push(href);
  }

  const shownHits = query.trim().length < 2 ? [] : hits;
  const allowed = new Set(items.map((i) => i.key));
  const actions = ACTIONS.filter((a) => allowed.has(a.needs));

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="flex min-w-0 items-center gap-2 rounded-md border border-line px-3 py-1.5 text-sm text-muted hover:text-foreground sm:w-72"
      >
        <Search aria-hidden className="size-4 shrink-0" />
        <span className="truncate">{t("palette.open")}</span>
        <kbd dir="ltr" className="ms-auto hidden font-mono text-xs sm:inline">
          ⌘K
        </kbd>
      </button>
      <Dialog open={open} onClose={() => setOpen(false)} title={t("palette.title")}>
        <Command label={t("palette.title")} data-role={role} className="space-y-2">
          <Command.Input
            value={query}
            onValueChange={setQuery}
            placeholder={t("palette.placeholder")}
            className="w-full rounded-md border border-line bg-background px-3 py-2 text-sm"
          />
          <Command.List className="max-h-80 overflow-y-auto">
            <Command.Empty className="px-3 py-6 text-center text-sm text-muted">
              {t("palette.empty")}
            </Command.Empty>
            {shownHits.length > 0 ? (
              <Command.Group heading={t("palette.results")} className={GROUP}>
                {shownHits.map((hit) => (
                  <Command.Item
                    key={`${hit.kind}:${hit.href}`}
                    value={`${hit.kind} ${hit.title} ${hit.subtitle ?? ""} ${query}`}
                    onSelect={() => go(hit.href)}
                    className={ITEM}
                  >
                    <span className="text-xs text-muted">{t(`palette.kinds.${hit.kind}`)}</span>
                    <span className="truncate">{hit.title}</span>
                    {hit.subtitle ? (
                      <span dir="auto" className="ms-auto truncate text-xs text-muted">
                        {hit.subtitle}
                      </span>
                    ) : null}
                  </Command.Item>
                ))}
              </Command.Group>
            ) : null}
            {actions.length > 0 ? (
              <Command.Group heading={t("palette.actions")} className={GROUP}>
                {actions.map((a) => (
                  <Command.Item key={a.key} onSelect={() => go(a.href)} className={ITEM}>
                    <Plus aria-hidden className="size-4 text-muted" />
                    {t(`palette.${a.key}`)}
                  </Command.Item>
                ))}
              </Command.Group>
            ) : null}
            <Command.Group heading={t("palette.screens")} className={GROUP}>
              {items.map((item) => {
                const Icon = NAV_ICONS[item.icon];
                return (
                  <Command.Item key={item.key} onSelect={() => go(item.href)} className={ITEM}>
                    <Icon aria-hidden className="size-4 text-muted" />
                    {t(`nav.${item.key}`)}
                  </Command.Item>
                );
              })}
            </Command.Group>
          </Command.List>
        </Command>
      </Dialog>
    </>
  );
}

const GROUP =
  "[&_[cmdk-group-heading]]:px-3 [&_[cmdk-group-heading]]:py-1.5 [&_[cmdk-group-heading]]:text-xs [&_[cmdk-group-heading]]:text-muted";
const ITEM =
  "flex cursor-pointer items-center gap-2.5 rounded-md px-3 py-2 text-sm data-[selected=true]:bg-surface-2";
