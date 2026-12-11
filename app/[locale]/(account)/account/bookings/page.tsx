import type { Metadata } from "next";
import { getLocale, getTranslations } from "next-intl/server";

import { AccountShell, EmptyState } from "@/components/site/account/account-shell";
import type { Locale } from "@/i18n/routing";
import { requireSession } from "@/lib/auth/guards";
import { formatSlot } from "@/lib/booking/time";
import { userBookings } from "@/lib/commerce/library";
import { pageMetadata } from "@/lib/seo/metadata";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("Account");
  return pageMetadata({ href: "/account/bookings", title: t("tabs.bookings"), noindex: true });
}

async function Bookings() {
  const locale = (await getLocale()) as Locale;
  const t = await getTranslations("Account");
  const { user } = await requireSession(locale);
  const list = await userBookings(user.id);
  if (list.length === 0) {
    return (
      <EmptyState message={t("noBookings")} cta={{ href: "/consultation", label: t("bookNow") }} />
    );
  }
  return (
    <ul className="space-y-4">
      {list.map((b) => (
        <li key={b.id} className="space-y-2 rounded-2xl border border-line bg-surface p-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="font-semibold">{formatSlot(b.startsAt, locale)}</span>
            <span className="rounded-full border border-line px-2.5 py-0.5 text-xs">
              {b.orderStatus === "refunded" ? t("status.refunded") : t(`bookingStatus.${b.status}`)}
            </span>
          </div>
          <p className="text-sm text-muted">{t("timeZone")}</p>
          {b.topic ? <p>{b.topic}</p> : null}
          {b.meetingLink && b.status === "confirmed" ? (
            <a
              href={b.meetingLink}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-block rounded-md bg-cta px-4 py-2 font-medium text-white hover:bg-pulse-deep"
            >
              {t("join")}
            </a>
          ) : b.status === "confirmed" ? (
            <p className="text-sm text-muted">{t("linkLater")}</p>
          ) : null}
        </li>
      ))}
    </ul>
  );
}

export default function BookingsPage() {
  return (
    <AccountShell active="bookings">
      <Bookings />
    </AccountShell>
  );
}
