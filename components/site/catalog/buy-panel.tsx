import { getLocale, getTranslations } from "next-intl/server";

import { Link } from "@/i18n/navigation";
import { addToCartAction } from "@/lib/actions/cart";
import type { ProductCardData } from "@/lib/data/catalog";

import { Price } from "./price";

const button =
  "rounded-md bg-cta px-6 py-3 font-medium text-white transition-colors hover:bg-pulse-deep";

/** Price + call to action. Products go to the cart (works without JS); consultations are booked. */
export async function BuyPanel({ product }: { product: ProductCardData }) {
  const [t, locale] = await Promise.all([getTranslations("Product"), getLocale()]);
  const consultation = product.type === "consultation";
  return (
    <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-line bg-surface p-5">
      <Price product={product} size="lg" />
      {consultation ? (
        <Link href="/consultation" className={button}>
          {t("bookConsultation")}
        </Link>
      ) : (
        <form action={addToCartAction.bind(null, locale, product.slug)}>
          <button type="submit" className={button}>
            {product.regularPrice === 0 ? t("getFree") : t("buy")}
          </button>
        </form>
      )}
    </div>
  );
}
