"use client";

import { type ReactNode, useId, useRef, useState } from "react";

import { cx } from "./primitives";

/**
 * WAI-ARIA tabs. Arrow keys follow the reading direction (RTL: ← moves to the next tab).
 * Panels stay mounted (hidden) so form state survives switching tabs.
 */
export function Tabs({
  tabs,
  initial,
}: {
  tabs: { key: string; label: ReactNode; badge?: ReactNode; content: ReactNode }[];
  initial?: string;
}) {
  const [active, setActive] = useState(initial ?? tabs[0]?.key);
  const base = useId();
  const refs = useRef<(HTMLButtonElement | null)[]>([]);

  function onKeyDown(e: React.KeyboardEvent, index: number) {
    const rtl = getComputedStyle(e.currentTarget).direction === "rtl";
    const next = { ArrowLeft: rtl ? 1 : -1, ArrowRight: rtl ? -1 : 1 }[e.key];
    let target: number | undefined;
    if (next) target = (index + next + tabs.length) % tabs.length;
    if (e.key === "Home") target = 0;
    if (e.key === "End") target = tabs.length - 1;
    if (target === undefined) return;
    e.preventDefault();
    setActive(tabs[target]!.key);
    refs.current[target]?.focus();
  }

  return (
    <div>
      <div role="tablist" className="mb-4 flex gap-1 overflow-x-auto border-b border-line">
        {tabs.map((tab, i) => (
          <button
            key={tab.key}
            ref={(el) => {
              refs.current[i] = el;
            }}
            type="button"
            role="tab"
            id={`${base}-tab-${tab.key}`}
            aria-selected={active === tab.key}
            aria-controls={`${base}-panel-${tab.key}`}
            tabIndex={active === tab.key ? 0 : -1}
            onClick={() => setActive(tab.key)}
            onKeyDown={(e) => onKeyDown(e, i)}
            className={cx(
              "-mb-px flex items-center gap-1.5 border-b-2 px-3 py-2 text-sm whitespace-nowrap transition-colors",
              active === tab.key
                ? "border-vital-green font-semibold text-foreground"
                : "border-transparent text-muted hover:text-foreground",
            )}
          >
            {tab.label}
            {tab.badge}
          </button>
        ))}
      </div>
      {tabs.map((tab) => (
        <div
          key={tab.key}
          role="tabpanel"
          id={`${base}-panel-${tab.key}`}
          aria-labelledby={`${base}-tab-${tab.key}`}
          hidden={active !== tab.key}
        >
          {tab.content}
        </div>
      ))}
    </div>
  );
}
