import type { Metadata } from "next";
import { hasLocale, NextIntlClientProvider } from "next-intl";
import { getLocale, getTranslations } from "next-intl/server";
import { notFound } from "next/navigation";

import { HeartbeatProvider } from "@/components/motion/heartbeat-provider";
import { MotionProvider } from "@/components/motion/motion-provider";
import { SiteFooter } from "@/components/site/site-footer";
import { AnnouncementBar } from "@/components/site/announcement-bar";
import { SiteHeader } from "@/components/site/site-header";
import { WhatsappButton } from "@/components/site/whatsapp-button";
import { getDirection, routing } from "@/i18n/routing";
import { BRAND } from "@/lib/brand";
import { publicEnv } from "@/lib/public-env";
import { fontVariables } from "@/lib/fonts";
import { clientMessages } from "@/lib/i18n/client-messages";

import "../globals.css";

export function generateStaticParams() {
  return routing.locales.map((locale) => ({ locale }));
}

export async function generateMetadata(): Promise<Metadata> {
  const locale = await getLocale();
  const t = await getTranslations("Metadata");
  const brand = BRAND[locale];

  return {
    metadataBase: new URL(publicEnv.NEXT_PUBLIC_SITE_URL),
    title: { default: brand, template: `%s | ${brand}` },
    description: t("description"),
    applicationName: brand,
  };
}

export default async function LocaleLayout({ children }: LayoutProps<"/[locale]">) {
  const locale = await getLocale();
  if (!hasLocale(routing.locales, locale)) notFound();

  const t = await getTranslations("Common");

  return (
    // suppressHydrationWarning: the home intro's inline script sets data-intro on <html> before
    // hydration (one level only; children are still checked).
    <html
      lang={locale}
      dir={getDirection(locale)}
      className={fontVariables}
      suppressHydrationWarning
    >
      <body
        className={`${locale === "ar" ? "font-arabic" : "font-sans"} flex min-h-dvh flex-col bg-background text-foreground`}
      >
        <a
          href="#main"
          className="sr-only focus:not-sr-only focus:fixed focus:start-4 focus:top-4 focus:z-50 focus:rounded-md focus:bg-surface-2 focus:px-4 focus:py-2"
        >
          {t("skipToContent")}
        </a>
        <NextIntlClientProvider messages={await clientMessages("Common")}>
          <MotionProvider>
            <HeartbeatProvider>
              <AnnouncementBar />
              <SiteHeader />
              <main id="main" tabIndex={-1} className="flex-1 focus:outline-none">
                {children}
              </main>
              <SiteFooter />
              <WhatsappButton />
            </HeartbeatProvider>
          </MotionProvider>
        </NextIntlClientProvider>
      </body>
    </html>
  );
}
