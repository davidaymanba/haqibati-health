import type { Metadata } from "next";
import { NextIntlClientProvider } from "next-intl";
import { getMessages, getTranslations } from "next-intl/server";

import { THEME_SCRIPT } from "@/components/admin/ui/theme";
import { ToastProvider } from "@/components/admin/ui/toast";
import { BRAND } from "@/lib/brand";
import { fontVariables } from "@/lib/fonts";

import "../globals.css";

// The admin is Arabic-only (§4) and lives outside app/[locale], so next/root-params has no locale here.
// Always pass `locale: "ar"` explicitly to next-intl in /admin.
const LOCALE = "ar";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations({ locale: LOCALE, namespace: "Admin" });
  return {
    title: { default: `${t("title")} | ${BRAND.ar}`, template: `%s | ${t("title")}` },
    robots: { index: false, follow: false },
  };
}

export default async function AdminRootLayout({ children }: LayoutProps<"/admin">) {
  const messages = await getMessages({ locale: LOCALE });
  return (
    // suppressHydrationWarning: THEME_SCRIPT sets data-theme on <html> before React hydrates.
    <html lang={LOCALE} dir="rtl" className={fontVariables} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_SCRIPT }} />
      </head>
      <body className="min-h-dvh bg-background font-arabic text-foreground">
        <NextIntlClientProvider locale={LOCALE} messages={messages} timeZone="Asia/Riyadh">
          <ToastProvider>{children}</ToastProvider>
        </NextIntlClientProvider>
      </body>
    </html>
  );
}
