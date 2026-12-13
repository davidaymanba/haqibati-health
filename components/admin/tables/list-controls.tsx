import { Search } from "lucide-react";
import { getTranslations } from "next-intl/server";
import Link from "next/link";
import type { ReactNode } from "react";

import { formatNumber } from "@/lib/admin/format";
import { pageCount } from "@/lib/admin/pagination";

/**
 * Search + filters as a plain GET form: works without JS, and the URL is shareable.
 * Filters are <select name=…> children; "page" resets on every new search.
 */
export async function FilterBar({
  q,
  children,
  resetHref,
}: {
  q?: string;
  children?: ReactNode;
  resetHref: string;
}) {
  const t = await getTranslations({ locale: "ar", namespace: "Admin" });
  return (
    <form role="search" className="mb-4 flex flex-wrap items-end gap-2">
      <label className="relative min-w-56 flex-1">
        <span className="sr-only">{t("list.search")}</span>
        <Search
          aria-hidden
          className="pointer-events-none absolute start-3 top-2.5 size-4 text-muted"
        />
        <input
          type="search"
          name="q"
          defaultValue={q}
          placeholder={t("list.search")}
          className="block w-full rounded-md border border-line bg-surface py-2 ps-9 pe-3 text-sm"
        />
      </label>
      {children}
      <button
        type="submit"
        className="rounded-md border border-line bg-surface px-3.5 py-2 text-sm hover:bg-surface-2"
      >
        {t("list.apply")}
      </button>
      <Link href={resetHref} className="px-2 py-2 text-sm text-muted hover:text-foreground">
        {t("list.reset")}
      </Link>
    </form>
  );
}

export function FilterSelect({
  name,
  label,
  value,
  options,
}: {
  name: string;
  label: string;
  value?: string;
  options: { value: string; label: string }[];
}) {
  return (
    <label className="text-sm">
      <span className="sr-only">{label}</span>
      <select
        name={name}
        defaultValue={value ?? ""}
        aria-label={label}
        className="rounded-md border border-line bg-surface px-3 py-2 text-sm"
      >
        <option value="">{label}</option>
        {options.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>
    </label>
  );
}

/** Keeps the current filters, changes the page. */
export async function Pagination({
  page,
  total,
  basePath,
  params,
}: {
  page: number;
  total: number;
  basePath: string;
  params: Record<string, string | undefined>;
}) {
  const t = await getTranslations({ locale: "ar", namespace: "Admin" });
  const pages = pageCount(total);
  const href = (p: number) => {
    const search = new URLSearchParams();
    for (const [k, v] of Object.entries(params)) if (v && k !== "page") search.set(k, v);
    if (p > 1) search.set("page", String(p));
    const s = search.toString();
    return s ? `${basePath}?${s}` : basePath;
  };
  return (
    <nav
      aria-label={t("list.pagination")}
      className="mt-4 flex items-center justify-between text-sm text-muted"
    >
      <span>{t("list.total", { n: formatNumber(total) })}</span>
      {pages > 1 ? (
        <div className="flex items-center gap-2">
          {page > 1 ? (
            <Link
              href={href(page - 1)}
              className="rounded-md border border-line px-3 py-1.5 hover:bg-surface-2"
            >
              {t("list.previous")}
            </Link>
          ) : null}
          <span>{t("list.pageOf", { page: formatNumber(page), pages: formatNumber(pages) })}</span>
          {page < pages ? (
            <Link
              href={href(page + 1)}
              className="rounded-md border border-line px-3 py-1.5 hover:bg-surface-2"
            >
              {t("list.next")}
            </Link>
          ) : null}
        </div>
      ) : null}
    </nav>
  );
}
