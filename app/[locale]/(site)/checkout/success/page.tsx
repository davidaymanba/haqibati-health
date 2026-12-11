import { CircleCheck, LoaderCircle } from "lucide-react";
import type { Metadata } from "next";
import { getLocale, getTranslations } from "next-intl/server";
import { Suspense } from "react";

import { AutoRefresh } from "@/components/site/commerce/auto-refresh";
import { Link, redirect } from "@/i18n/navigation";
import type { Locale } from "@/i18n/routing";
import { orderResult } from "@/lib/commerce/result";
import { pageMetadata } from "@/lib/seo/metadata";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("Result");
  return pageMetadata({ href: "/checkout/success", title: t("successTitle"), noindex: true });
}

const primary =
  "inline-block rounded-md bg-cta px-5 py-2.5 font-medium text-white hover:bg-pulse-deep";
const secondary = "inline-block rounded-md border border-line px-5 py-2.5 hover:bg-surface";

async function Result({ searchParams }: { searchParams: Promise<{ ref?: string }> }) {
  const [t, locale] = await Promise.all([
    getTranslations("Result"),
    getLocale() as Promise<Locale>,
  ]);
  const { ref } = await searchParams;
  const order = await orderResult(ref);
  if (!order) redirect({ href: "/cart", locale });
  if (order!.status === "failed" || order!.status === "cancelled") {
    redirect({ href: `/checkout/failed?ref=${ref}`, locale });
  }

  if (order!.status === "pending") {
    return (
      <div className="space-y-4" aria-live="polite">
        <AutoRefresh />
        <LoaderCircle
          aria-hidden="true"
          className="size-10 animate-spin text-muted motion-reduce:animate-none"
        />
        <h1 className="text-3xl font-bold">{t("confirmingTitle")}</h1>
        <p className="text-muted">{t("confirming", { number: order!.number })}</p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <CircleCheck aria-hidden="true" className="size-12 text-vital-green" />
      <h1 className="text-3xl font-bold">{t("successTitle")}</h1>
      <p>{t("success", { number: order!.number })}</p>
      {order!.flag === "slot_taken" ? <p className="text-pulse-red">{t("slotTaken")}</p> : null}
      <p className="text-muted">{t("emailSent")}</p>
      <div className="flex flex-wrap gap-3">
        <Link href="/account" className={primary}>
          {t("toAccount")}
        </Link>
        <Link href="/shop" className={secondary}>
          {t("toShop")}
        </Link>
      </div>
    </div>
  );
}

export default function SuccessPage({ searchParams }: { searchParams: Promise<{ ref?: string }> }) {
  return (
    <div className="mx-auto max-w-2xl px-6 py-16">
      <Suspense fallback={<div className="min-h-[100svh]" />}>
        <Result searchParams={searchParams} />
      </Suspense>
    </div>
  );
}
