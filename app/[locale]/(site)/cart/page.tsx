import { X } from "lucide-react";
import type { Metadata } from "next";
import { getLocale, getTranslations } from "next-intl/server";
import { Suspense } from "react";

import { OrderSummary } from "@/components/site/commerce/order-summary";
import { Link } from "@/i18n/navigation";
import type { Locale } from "@/i18n/routing";
import { removeFromCartAction } from "@/lib/actions/cart";
import { getCart } from "@/lib/commerce/cart";
import { priceCart } from "@/lib/commerce/pricing";
import { localized } from "@/lib/i18n/pick";
import { pageMetadata } from "@/lib/seo/metadata";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("Cart");
  return pageMetadata({ href: "/cart", title: t("title"), noindex: true });
}

const primary =
  "inline-block rounded-md bg-cta px-6 py-3 font-medium text-white transition-colors hover:bg-pulse-deep";

async function CartContents() {
  const [t, locale] = await Promise.all([getTranslations("Cart"), getLocale() as Promise<Locale>]);
  const cart = await getCart();
  if (!cart || cart.lines.length === 0) {
    return (
      <div className="space-y-6">
        <p className="text-muted">{t("empty")}</p>
        <Link href="/shop" className={primary}>
          {t("browse")}
        </Link>
      </div>
    );
  }
  const totals = priceCart(cart.lines, null);
  return (
    <div className="space-y-8">
      <OrderSummary
        locale={locale}
        subtotal={totals.subtotal}
        discount={0}
        total={totals.total}
        lines={cart.lines.map((line) => {
          const title = localized(line, "title", locale);
          return {
            key: line.itemId,
            title,
            amount: line.unitPrice,
            action: (
              <form action={removeFromCartAction.bind(null, locale, line.itemId)}>
                <button
                  type="submit"
                  aria-label={t("remove", { title })}
                  className="grid size-9 place-items-center rounded-md border border-line text-muted hover:text-foreground"
                >
                  <X aria-hidden="true" className="size-4" />
                </button>
              </form>
            ),
          };
        })}
      />
      <div className="flex flex-wrap items-center justify-between gap-4">
        <Link href="/shop" className="text-muted underline-offset-4 hover:underline">
          {t("continue")}
        </Link>
        <Link href="/checkout" className={primary}>
          {t("checkout")}
        </Link>
      </div>
    </div>
  );
}

export default async function CartPage() {
  const t = await getTranslations("Cart");
  return (
    <div className="mx-auto max-w-3xl px-6 py-16">
      <h1 className="mb-8 text-3xl font-bold">{t("title")}</h1>
      <Suspense fallback={<div className="min-h-[50svh]" />}>
        <CartContents />
      </Suspense>
    </div>
  );
}
