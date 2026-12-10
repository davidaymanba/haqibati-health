import { getLocale, getTranslations } from "next-intl/server";

import { JsonLd } from "@/components/seo/json-ld";
import { Link } from "@/i18n/navigation";
import { breadcrumbLd } from "@/lib/seo/jsonld";

export type Crumb = { label: string; href?: string };

/** Visible breadcrumb trail, plus its BreadcrumbList JSON-LD. */
export async function Breadcrumbs({ items }: { items: Crumb[] }) {
  const [t, locale] = await Promise.all([getTranslations("Catalog"), getLocale()]);
  return (
    <nav aria-label={t("breadcrumbs")} className="text-sm text-muted">
      <ol className="flex flex-wrap items-center gap-x-2 gap-y-1">
        {items.map((item, i) => (
          <li key={`${item.label}-${i}`} className="flex items-center gap-2">
            {i > 0 ? <span aria-hidden="true">/</span> : null}
            {item.href && i < items.length - 1 ? (
              <Link href={item.href} className="hover:text-foreground">
                {item.label}
              </Link>
            ) : (
              <span
                aria-current={i === items.length - 1 ? "page" : undefined}
                className="text-foreground"
              >
                {item.label}
              </span>
            )}
          </li>
        ))}
      </ol>
      <JsonLd data={breadcrumbLd(locale, items)} />
    </nav>
  );
}
