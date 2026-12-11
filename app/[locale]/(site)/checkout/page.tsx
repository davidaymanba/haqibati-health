import type { Metadata } from "next";
import { NextIntlClientProvider } from "next-intl";
import { getLocale, getTranslations } from "next-intl/server";
import { Suspense } from "react";

import { CheckoutForm } from "@/components/site/commerce/checkout-form";
import { OrderSummary } from "@/components/site/commerce/order-summary";
import { redirect } from "@/i18n/navigation";
import type { Locale } from "@/i18n/routing";
import { getSession } from "@/lib/auth/guards";
import { getCart } from "@/lib/commerce/cart";
import { priceCart } from "@/lib/commerce/pricing";
import { clientMessages } from "@/lib/i18n/client-messages";
import { localized } from "@/lib/i18n/pick";
import { pageMetadata } from "@/lib/seo/metadata";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("Checkout");
  return pageMetadata({ href: "/checkout", title: t("title"), noindex: true });
}

async function CheckoutContents() {
  const locale = (await getLocale()) as Locale;
  const [cart, session] = await Promise.all([getCart(), getSession()]);
  if (!cart || cart.lines.length === 0) redirect({ href: "/cart", locale });
  const lines = cart!.lines;
  const totals = priceCart(lines, null);
  return (
    <div className="grid gap-10 lg:grid-cols-[1fr_minmax(0,24rem)]">
      <NextIntlClientProvider messages={await clientMessages("Common", "Checkout", "Forms")}>
        <CheckoutForm
          defaults={{ name: session?.user.name ?? "", email: session?.user.email ?? "" }}
          emailLocked={Boolean(session)}
          free={totals.total === 0}
        />
      </NextIntlClientProvider>
      <OrderSummary
        locale={locale}
        subtotal={totals.subtotal}
        discount={0}
        total={totals.total}
        lines={lines.map((l) => ({
          key: l.itemId,
          title: localized(l, "title", locale),
          amount: l.unitPrice,
        }))}
      />
    </div>
  );
}

export default async function CheckoutPage() {
  const t = await getTranslations("Checkout");
  return (
    <div className="mx-auto max-w-5xl px-6 py-16">
      <h1 className="mb-8 text-3xl font-bold">{t("title")}</h1>
      <Suspense fallback={<div className="min-h-[100svh]" />}>
        <CheckoutContents />
      </Suspense>
    </div>
  );
}
