import { ShoppingBag } from "lucide-react";
import { getLocale, getTranslations } from "next-intl/server";

import { Link } from "@/i18n/navigation";
import { cartCount } from "@/lib/commerce/cart";

const iconLink =
  "relative grid size-10 place-items-center rounded-md border border-line text-muted transition-colors hover:text-foreground";

/** Header cart link. The badge reads the cart (cookies), so the header renders it in <Suspense>. */
export async function CartLink() {
  const [nav, locale] = await Promise.all([getTranslations("Nav"), getLocale()]);
  const count = await cartCount();
  const digits = new Intl.NumberFormat(locale === "ar" ? "ar-SA-u-nu-arab" : "en").format(count);
  return (
    <Link
      href="/cart"
      aria-label={count > 0 ? nav("cartCount", { count }) : nav("cart")}
      className={iconLink}
    >
      <ShoppingBag aria-hidden="true" className="size-5" />
      {count > 0 ? (
        <span className="absolute -end-1.5 -top-1.5 grid min-w-5 place-items-center rounded-full bg-cta px-1 text-xs font-bold text-white">
          {digits}
        </span>
      ) : null}
    </Link>
  );
}

/** Fallback while the count loads: the same link without a badge. */
export async function CartLinkFallback() {
  const nav = await getTranslations("Nav");
  return (
    <Link href="/cart" aria-label={nav("cart")} className={iconLink}>
      <ShoppingBag aria-hidden="true" className="size-5" />
    </Link>
  );
}
