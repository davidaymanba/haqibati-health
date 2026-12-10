import { getTranslations } from "next-intl/server";

import { Link } from "@/i18n/navigation";
import type { ProductCardData } from "@/lib/data/catalog";

import { Price } from "./price";

/**
 * Price + call to action. Purchasing arrives in Phase 4: until then the button leads to /cart,
 * which explains that online purchase is coming soon. Consultations go to the booking page.
 */
export async function BuyPanel({ product }: { product: ProductCardData }) {
  const t = await getTranslations("Product");
  const consultation = product.type === "consultation";
  return (
    <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-line bg-surface p-5">
      <Price product={product} size="lg" />
      <Link
        href={consultation ? "/consultation" : `/cart?add=${encodeURIComponent(product.slug)}`}
        className="rounded-md bg-pulse-red px-6 py-3 font-medium text-white transition-colors hover:bg-pulse-deep"
      >
        {consultation ? t("bookConsultation") : t("buy")}
      </Link>
    </div>
  );
}
