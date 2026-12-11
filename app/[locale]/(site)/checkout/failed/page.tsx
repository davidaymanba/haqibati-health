import { CircleAlert } from "lucide-react";
import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { Suspense } from "react";

import { Link } from "@/i18n/navigation";
import { orderResult } from "@/lib/commerce/result";
import { pageMetadata } from "@/lib/seo/metadata";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("Result");
  return pageMetadata({ href: "/checkout/failed", title: t("failedTitle"), noindex: true });
}

async function OrderNumber({ searchParams }: { searchParams: Promise<{ ref?: string }> }) {
  const t = await getTranslations("Result");
  const order = await orderResult((await searchParams).ref);
  return order ? <p className="text-muted">{t("failedOrder", { number: order.number })}</p> : null;
}

export default async function FailedPage({
  searchParams,
}: {
  searchParams: Promise<{ ref?: string }>;
}) {
  const t = await getTranslations("Result");
  return (
    <div className="mx-auto max-w-2xl space-y-6 px-6 py-16">
      <CircleAlert aria-hidden="true" className="size-12 text-pulse-red" />
      <h1 className="text-3xl font-bold">{t("failedTitle")}</h1>
      <p>{t("failed")}</p>
      <Suspense>
        <OrderNumber searchParams={searchParams} />
      </Suspense>
      <div className="flex flex-wrap gap-3">
        <Link
          href="/checkout"
          className="inline-block rounded-md bg-cta px-5 py-2.5 font-medium text-white hover:bg-pulse-deep"
        >
          {t("retry")}
        </Link>
        <Link
          href="/contact"
          className="inline-block rounded-md border border-line px-5 py-2.5 hover:bg-surface"
        >
          {t("contact")}
        </Link>
      </div>
    </div>
  );
}
