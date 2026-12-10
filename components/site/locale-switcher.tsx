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
      aria-label={t("switchLanguageLabel")}
      className="rounded-md border border-line px-3 py-1.5 text-sm text-muted transition-colors hover:text-foreground"
    >
      <span lang={target}>{t("switchLanguage")}</span>
    </Link>
  );
}
