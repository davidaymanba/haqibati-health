"use client";

import { useTranslations } from "next-intl";
import { createContext, type ReactNode, useContext, useEffect, useRef, useState } from "react";

/**
 * Unsaved-changes guard (§8). Editors call `useUnsavedChanges(dirty)`; while any is dirty:
 * - reloading or closing the tab asks the browser's own prompt (beforeunload),
 * - clicking an in-app link (sidebar, breadcrumbs…) or a palette entry asks to confirm,
 * - a <Dialog> holding a dirty form asks before closing (Escape or ✕).
 */
const dirtyEditors = new Set<symbol>();

export function hasUnsavedChanges(): boolean {
  return dirtyEditors.size > 0;
}

/** Scope of one dialog: it only asks when one of its own editors is dirty. */
const UnsavedScope = createContext<Set<symbol> | null>(null);

export function UnsavedScopeProvider({
  scope,
  children,
}: {
  scope: Set<symbol>;
  children: ReactNode;
}) {
  return <UnsavedScope.Provider value={scope}>{children}</UnsavedScope.Provider>;
}

export function useUnsavedChanges(dirty: boolean) {
  const scope = useContext(UnsavedScope);
  const id = useRef<symbol>(null);
  useEffect(() => {
    if (!dirty) return;
    const key = (id.current ??= Symbol("editor"));
    dirtyEditors.add(key);
    scope?.add(key);
    const onBeforeUnload = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", onBeforeUnload);
    return () => {
      dirtyEditors.delete(key);
      scope?.delete(key);
      window.removeEventListener("beforeunload", onBeforeUnload);
    };
  }, [dirty, scope]);
}

/**
 * Dirty flag for a useState-based form: compares the value with the last saved one.
 * Call `markSaved()` after a successful save.
 */
export function useDirtyValue<T>(value: T) {
  const json = JSON.stringify(value);
  const [baseline, setBaseline] = useState(json);
  const dirty = json !== baseline;
  useUnsavedChanges(dirty);
  return { dirty, markSaved: () => setBaseline(json) };
}

/** Hook for imperative navigations (palette, router.push). */
export function useConfirmLeave() {
  const t = useTranslations("Admin");
  return () => !hasUnsavedChanges() || window.confirm(t("unsavedLeave"));
}

/** Mounted once in the panel layout: intercepts in-app link clicks while an editor is dirty. */
export function LeaveGuard() {
  const confirmLeave = useConfirmLeave();
  useEffect(() => {
    function onClick(e: MouseEvent) {
      if (!hasUnsavedChanges() || e.defaultPrevented || e.button !== 0) return;
      if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return; // new tab or window
      const anchor = (e.target as Element | null)?.closest?.("a[href]");
      if (!(anchor instanceof HTMLAnchorElement)) return;
      if (anchor.target && anchor.target !== "_self") return;
      if (anchor.hasAttribute("download")) return;
      const url = new URL(anchor.href, location.href);
      if (url.origin !== location.origin) return; // leaving the site: beforeunload asks
      if (url.pathname === location.pathname && url.search === location.search) return;
      if (!confirmLeave()) {
        e.preventDefault();
        e.stopPropagation();
      }
    }
    window.addEventListener("click", onClick, true);
    return () => window.removeEventListener("click", onClick, true);
  }, [confirmLeave]);
  return null;
}
