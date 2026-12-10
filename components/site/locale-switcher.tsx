"use client";

import { useLocale, useTranslations } from "next-intl";

import { Link, usePathname } from "@/i18n/navigation";
import { routing } from "@/i18n/routing";

/** Switches language while staying on the equivalent page. */
export function LocaleSwitcher() {
  const t = useTranslations("Common");
  const locale = useLocale();
  const pathname = usePathname();
  const target = routing.locales.find((l) => l !== locale) ?? routing.defaultLocale;

  return (
    <Link
      href={pathname}
      locale={target}
      hrefLang={target}
      className="rounded-md border border-line px-2 py-1.5 text-sm text-muted transition-colors hover:text-foreground sm:px-3"
    >
      {/* The visible language name is part of the accessible name (WCAG 2.5.3). */}
      <span lang={target}>{t("switchLanguage")}</span>
      <span className="sr-only"> — {t("switchLanguageLabel")}</span>
    </Link>
  );
}
