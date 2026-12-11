import { Download } from "lucide-react";
import type { Metadata } from "next";
import { getLocale, getTranslations } from "next-intl/server";

import { AccountShell, EmptyState } from "@/components/site/account/account-shell";
import type { Locale } from "@/i18n/routing";
import { requireSession } from "@/lib/auth/guards";
import { formatDay } from "@/lib/booking/time";
import { userDownloads } from "@/lib/commerce/library";
import { localized } from "@/lib/i18n/pick";
import { pageMetadata } from "@/lib/seo/metadata";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("Account");
  return pageMetadata({ href: "/account/downloads", title: t("tabs.downloads"), noindex: true });
}

const ERRORS = ["notFound", "exhausted", "expired", "rateLimited"] as const;

async function Downloads({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const locale = (await getLocale()) as Locale;
  const t = await getTranslations("Account");
  const { user } = await requireSession(locale);
  const [list, { error }] = await Promise.all([userDownloads(user.id), searchParams]);
  const errorKey = ERRORS.find((e) => e === error);
  const number = new Intl.NumberFormat(locale === "ar" ? "ar-SA-u-nu-arab" : "en");
  const now = new Date();
  return (
    <div className="space-y-6">
      {errorKey ? (
        <p role="alert" className="rounded-xl border border-pulse-red/40 p-4 text-pulse-red">
          {t(`downloadErrors.${errorKey}`)}
        </p>
      ) : null}
      {list.length === 0 ? (
        <EmptyState message={t("noDownloads")} cta={{ href: "/shop", label: t("browse") }} />
      ) : (
        <ul className="space-y-3">
          {list.map((d) => {
            const left = Math.max(d.maxDownloads - d.downloadsUsed, 0);
            const expired = d.expiresAt !== null && d.expiresAt <= now;
            const usable = left > 0 && !expired;
            return (
              <li
                key={d.grantId}
                className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-line bg-surface p-5"
              >
                <div className="space-y-1">
                  <p className="font-medium">
                    {localized({ titleAr: d.titleAr, titleEn: d.titleEn }, "title", locale)}
                  </p>
                  <p className="text-sm text-muted" dir="auto">
                    {d.filename}
                  </p>
                  <p className="text-sm text-muted">
                    {t("downloadsLeft", {
                      left: number.format(left),
                      max: number.format(d.maxDownloads),
                    })}
                    {d.expiresAt
                      ? ` · ${t("expires", { date: formatDay(d.expiresAt, locale) })}`
                      : ""}
                  </p>
                </div>
                {usable ? (
                  // A plain link: the API route redirects to a short-lived signed URL.
                  <a
                    href={`/api/download/${d.grantId}?lang=${locale}`}
                    className="inline-flex items-center gap-2 rounded-md bg-cta px-4 py-2 font-medium text-white hover:bg-pulse-deep"
                  >
                    <Download aria-hidden="true" className="size-4" />
                    {t("download")}
                  </a>
                ) : (
                  <span className="text-sm text-muted">
                    {expired ? t("downloadErrors.expired") : t("downloadErrors.exhausted")}
                  </span>
                )}
              </li>
            );
          })}
        </ul>
      )}
      <p className="text-sm text-muted">{t("downloadsNote")}</p>
    </div>
  );
}

export default function DownloadsPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  return (
    <AccountShell active="downloads">
      <Downloads searchParams={searchParams} />
    </AccountShell>
  );
}
