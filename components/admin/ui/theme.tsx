"use client";

import { Monitor, Moon, Sun } from "lucide-react";
import { useTranslations } from "next-intl";
import { useSyncExternalStore } from "react";

/**
 * Admin light/dark/system theme (§3.5). Stored in localStorage; THEME_SCRIPT applies it before
 * first paint, so there is no flash. (Its hash goes in the CSP in Phase 7.)
 */
export const THEME_KEY = "hq-admin-theme";
export const THEME_SCRIPT = `try{var t=localStorage.getItem("${THEME_KEY}");document.documentElement.dataset.theme=t==="light"||t==="dark"?t:"system"}catch(e){}`;

const MODES = ["light", "dark", "system"] as const;
type Mode = (typeof MODES)[number];
const ICONS = { light: Sun, dark: Moon, system: Monitor };

const listeners = new Set<() => void>();

function readMode(): Mode {
  const current = document.documentElement.dataset.theme;
  return current === "light" || current === "dark" ? current : "system";
}

function applyMode(next: Mode) {
  document.documentElement.dataset.theme = next;
  try {
    localStorage.setItem(THEME_KEY, next);
  } catch {
    // Private mode: the choice lasts for this page only.
  }
  listeners.forEach((notify) => notify());
}

function subscribe(notify: () => void) {
  listeners.add(notify);
  return () => listeners.delete(notify);
}

export function ThemeToggle() {
  const t = useTranslations("Admin.theme");
  const mode = useSyncExternalStore(subscribe, readMode, () => "system" as Mode);
  const choose = applyMode;

  return (
    <div
      role="radiogroup"
      aria-label={t("label")}
      className="flex rounded-md border border-line p-0.5"
    >
      {MODES.map((m) => {
        const Icon = ICONS[m];
        return (
          <button
            key={m}
            type="button"
            role="radio"
            aria-checked={mode === m}
            aria-label={t(m)}
            title={t(m)}
            onClick={() => choose(m)}
            className={`rounded p-1.5 ${mode === m ? "bg-surface-2 text-foreground" : "text-muted hover:text-foreground"}`}
          >
            <Icon aria-hidden className="size-4" />
          </button>
        );
      })}
    </div>
  );
}
