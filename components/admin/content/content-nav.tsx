"use client";

import { useTranslations } from "next-intl";
import Link from "next/link";
import { usePathname } from "next/navigation";

import { cx } from "../ui/primitives";

const TABS = [
  { key: "pages", href: "/admin/content" },
  { key: "stats", href: "/admin/content/stats" },
  { key: "testimonials", href: "/admin/content/testimonials" },
  { key: "faqs", href: "/admin/content/faqs" },
  { key: "quiz", href: "/admin/content/quiz" },
] as const;

/** Sections of the content area, as links (each is its own page and URL). */
export function ContentNav() {
  const t = useTranslations("Admin.content.tabs");
  const pathname = usePathname();
  return (
    <nav aria-label={t("label")} className="mb-6 overflow-x-auto border-b border-line">
      <ul className="flex gap-1">
        {TABS.map((tab) => {
          const active = pathname === tab.href;
          return (
            <li key={tab.key}>
              <Link
                href={tab.href}
                aria-current={active ? "page" : undefined}
                className={cx(
                  "block border-b-2 px-3 py-2 text-sm whitespace-nowrap",
                  active
                    ? "border-vital-green font-bold text-foreground"
                    : "border-transparent text-muted hover:text-foreground",
                )}
              >
                {t(tab.key)}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
