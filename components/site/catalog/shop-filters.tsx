import Form from "next/form";
import { getLocale, getTranslations } from "next-intl/server";

import { CATEGORY_FAMILIES, PRODUCT_LEVELS } from "@/db/schema/catalog";
import { getPathname, Link } from "@/i18n/navigation";
import { SHOP_SORTS, type ShopFilters } from "@/lib/catalog/filters";

const control =
  "block w-full rounded-md border border-line bg-surface px-3 py-2.5 text-foreground focus:border-vital-green";

/** GET form: works without JS, soft-navigates with it (next/form). Filters live in the URL. */
export async function ShopFiltersForm({ filters }: { filters: ShopFilters }) {
  const locale = await getLocale();
  const [t, catalog] = await Promise.all([getTranslations("Shop"), getTranslations("Catalog")]);
  const action = getPathname({ href: "/shop", locale });
  const active = Boolean(filters.family || filters.level || filters.q || filters.sort);

  return (
    <Form
      action={action}
      aria-label={t("filters")}
      className="grid gap-4 rounded-2xl border border-line bg-surface/40 p-4 sm:grid-cols-2 lg:grid-cols-5 lg:items-end"
    >
      <label className="space-y-1.5 lg:col-span-2">
        <span className="block text-sm font-medium">{t("search")}</span>
        <input
          type="search"
          name="q"
          defaultValue={filters.q ?? ""}
          placeholder={t("searchPlaceholder")}
          maxLength={80}
          className={control}
        />
      </label>
      <label className="space-y-1.5">
        <span className="block text-sm font-medium">{t("family")}</span>
        <select name="family" defaultValue={filters.family ?? ""} className={control}>
          <option value="">{t("all")}</option>
          {CATEGORY_FAMILIES.map((f) => (
            <option key={f} value={f}>
              {catalog(`families.${f}`)}
            </option>
          ))}
        </select>
      </label>
      <label className="space-y-1.5">
        <span className="block text-sm font-medium">{t("level")}</span>
        <select name="level" defaultValue={filters.level ?? ""} className={control}>
          <option value="">{t("all")}</option>
          {PRODUCT_LEVELS.map((l) => (
            <option key={l} value={l}>
              {catalog(`levels.${l}`)}
            </option>
          ))}
        </select>
      </label>
      <label className="space-y-1.5">
        <span className="block text-sm font-medium">{t("sort")}</span>
        <select name="sort" defaultValue={filters.sort ?? "featured"} className={control}>
          {SHOP_SORTS.map((s) => (
            <option key={s} value={s}>
              {t(`sorts.${s}`)}
            </option>
          ))}
        </select>
      </label>
      <div className="flex items-center gap-3 sm:col-span-2 lg:col-span-5">
        <button
          type="submit"
          className="rounded-md bg-pulse-red px-5 py-2.5 font-medium text-white hover:bg-pulse-deep"
        >
          {t("apply")}
        </button>
        {active ? (
          <Link
            href="/shop"
            className="text-sm text-muted underline-offset-4 hover:text-foreground hover:underline"
          >
            {t("reset")}
          </Link>
        ) : null}
      </div>
    </Form>
  );
}
