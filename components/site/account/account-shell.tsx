import { getTranslations } from "next-intl/server";
import { Suspense } from "react";

import { Link } from "@/i18n/navigation";

export const ACCOUNT_TABS = ["overview", "orders", "downloads", "videos", "bookings"] as const;
export type AccountTab = (typeof ACCOUNT_TABS)[number];

const HREF: Record<AccountTab, string> = {
  overview: "/account",
  orders: "/account/orders",
  downloads: "/account/downloads",
  videos: "/account/videos",
  bookings: "/account/bookings",
};

/** Customer area frame: h1, section nav, and the session-reading content inside <Suspense>. */
export async function AccountShell({
  active,
  children,
}: {
  active: AccountTab;
  children: React.ReactNode;
}) {
  const t = await getTranslations("Account");
  return (
    <div className="mx-auto max-w-4xl px-6 py-16">
      <h1 className="mb-6 text-3xl font-bold">{t(`tabs.${active}`)}</h1>
      <nav aria-label={t("navLabel")} className="mb-10 overflow-x-auto border-b border-line">
        <ul className="flex gap-1">
          {ACCOUNT_TABS.map((tab) => (
            <li key={tab}>
              <Link
                href={HREF[tab]}
                aria-current={tab === active ? "page" : undefined}
                className={`block border-b-2 px-3 py-2 text-sm whitespace-nowrap ${
                  tab === active
                    ? "border-vital-green text-foreground"
                    : "border-transparent text-muted hover:text-foreground"
                }`}
              >
                {t(`tabs.${tab}`)}
              </Link>
            </li>
          ))}
        </ul>
      </nav>
      <Suspense fallback={<div className="min-h-[100svh]" />}>{children}</Suspense>
    </div>
  );
}

export function EmptyState({
  message,
  cta,
}: {
  message: string;
  cta?: { href: string; label: string };
}) {
  return (
    <div className="space-y-4 rounded-2xl border border-dashed border-line p-8 text-center">
      <p className="text-muted">{message}</p>
      {cta ? (
        <Link
          href={cta.href}
          className="inline-block rounded-md border border-line px-4 py-2 hover:bg-surface"
        >
          {cta.label}
        </Link>
      ) : null}
    </div>
  );
}
