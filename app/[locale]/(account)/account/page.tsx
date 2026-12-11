import { CalendarClock, Download, PlayCircle, Receipt } from "lucide-react";
import type { Metadata } from "next";
import { NextIntlClientProvider } from "next-intl";
import { getLocale, getTranslations } from "next-intl/server";

import { AccountShell } from "@/components/site/account/account-shell";
import { SignOutButton } from "@/components/site/auth/sign-out-button";
import { Link } from "@/i18n/navigation";
import type { Locale } from "@/i18n/routing";
import { requireSession } from "@/lib/auth/guards";
import { clientMessages } from "@/lib/i18n/client-messages";
import { pageMetadata } from "@/lib/seo/metadata";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("Account");
  return pageMetadata({ href: "/account", title: t("tabs.overview"), noindex: true });
}

const CARDS = [
  { key: "orders", href: "/account/orders", Icon: Receipt },
  { key: "downloads", href: "/account/downloads", Icon: Download },
  { key: "videos", href: "/account/videos", Icon: PlayCircle },
  { key: "bookings", href: "/account/bookings", Icon: CalendarClock },
] as const;

async function Overview() {
  const locale = (await getLocale()) as Locale;
  const [t, auth] = await Promise.all([getTranslations("Account"), getTranslations("Auth")]);
  const { user } = await requireSession(locale);
  return (
    <div className="space-y-10">
      <p>{auth("signedInAs", { email: user.email })}</p>
      <ul className="grid gap-4 sm:grid-cols-2">
        {CARDS.map(({ key, href, Icon }) => (
          <li key={key}>
            <Link
              href={href}
              className="flex items-center gap-3 rounded-2xl border border-line bg-surface p-5 hover:border-vital-green"
            >
              <Icon aria-hidden="true" className="size-6 shrink-0 text-vital-green" />
              <span className="font-medium">{t(`tabs.${key}`)}</span>
            </Link>
          </li>
        ))}
      </ul>
      <NextIntlClientProvider messages={await clientMessages("Common", "Auth")}>
        <SignOutButton />
      </NextIntlClientProvider>
    </div>
  );
}

export default function AccountPage() {
  return (
    <AccountShell active="overview">
      <Overview />
    </AccountShell>
  );
}
