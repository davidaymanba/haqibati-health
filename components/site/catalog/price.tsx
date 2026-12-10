import { getLocale, getTranslations } from "next-intl/server";

import { priceView } from "@/lib/catalog/price";

type Props = {
  product: { regularPrice: number; salePrice: number | null };
  size?: "sm" | "lg";
  className?: string;
};

/** Price per §10: "Free" for zero, a compare-at price only for a genuine discount. */
export async function Price({ product, size = "sm", className }: Props) {
  const locale = await getLocale();
  const t = await getTranslations("Catalog");
  const view = priceView(product, locale);
  const big = size === "lg" ? "text-3xl" : "text-lg";

  if (view.kind === "free") {
    return (
      <span className={`${big} font-semibold text-vital-green ${className ?? ""}`}>
        {t("free")}
      </span>
    );
  }
  return (
    <span className={`inline-flex flex-wrap items-baseline gap-x-2 ${className ?? ""}`}>
      <span className={`${big} font-semibold`}>
        <span className="sr-only">{t("price")}: </span>
        {view.formatted}
      </span>
      {view.compareAt ? (
        <>
          <s className="text-sm text-muted">
            <span className="sr-only">{t("compareAt")}: </span>
            {view.compareAt.formatted}
          </s>
          <span className="rounded bg-pulse-red/15 px-1.5 py-0.5 text-xs text-pulse-red">
            {t("percentOff", { n: view.compareAt.percentOff })}
          </span>
        </>
      ) : null}
    </span>
  );
}
