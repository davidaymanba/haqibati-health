import type { Metadata } from "next";
import { getLocale, getTranslations } from "next-intl/server";

import { AccountShell, EmptyState } from "@/components/site/account/account-shell";
import type { Locale } from "@/i18n/routing";
import { requireSession } from "@/lib/auth/guards";
import { formatDay } from "@/lib/booking/time";
import { userOrders } from "@/lib/commerce/library";
import { localized } from "@/lib/i18n/pick";
import { formatSar } from "@/lib/money";
import { pageMetadata } from "@/lib/seo/metadata";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("Account");
  return pageMetadata({ href: "/account/orders", title: t("tabs.orders"), noindex: true });
}

async function Orders() {
  const locale = (await getLocale()) as Locale;
  const t = await getTranslations("Account");
  const { user } = await requireSession(locale);
  const list = await userOrders(user.id);
  if (list.length === 0)
    return <EmptyState message={t("noOrders")} cta={{ href: "/shop", label: t("browse") }} />;
  return (
    <ul className="space-y-4">
      {list.map((o) => (
        <li key={o.id} className="rounded-2xl border border-line bg-surface p-5">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <span className="font-mono font-semibold" dir="ltr">
              {o.number}
            </span>
            <span className="text-sm text-muted">{formatDay(o.paidAt ?? o.createdAt, locale)}</span>
            <span className="rounded-full border border-line px-2.5 py-0.5 text-xs">
              {t(`status.${o.status}`)}
            </span>
          </div>
          <ul className="space-y-1 text-sm">
            {o.items.map((i) => (
              <li key={i.id}>
                {localized(
                  { titleAr: i.titleSnapshotAr, titleEn: i.titleSnapshotEn },
                  "title",
                  locale,
                )}
              </li>
            ))}
          </ul>
          <p className="mt-3 font-semibold tabular-nums">
            {o.total === 0 ? t("free") : formatSar(o.total, locale)}
          </p>
        </li>
      ))}
    </ul>
  );
}

export default function OrdersPage() {
  return (
    <AccountShell active="orders">
      <Orders />
    </AccountShell>
  );
}
