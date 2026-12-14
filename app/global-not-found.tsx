import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import Link from "next/link";

import { NotFoundView, PRIMARY_LINK, SECONDARY_LINK } from "@/components/site/not-found-view";
import { BRAND } from "@/lib/brand";
import { fontVariables } from "@/lib/fonts";

import "./globals.css";

/**
 * 404 for URLs that match no route and no locale (e.g. /admin/typo). The app has two root
 * layouts (app/[locale], app/admin), so Next renders this full document directly, without
 * any layout. Arabic (the source language) with a way to the English site. next/link with
 * explicit /ar and /en paths: there is no locale here for the i18n Link.
 */
export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations({ locale: "ar", namespace: "NotFound" });
  return { title: `${t("metaTitle")} | ${BRAND.ar}` };
}

export default async function GlobalNotFound() {
  const t = await getTranslations({ locale: "ar", namespace: "NotFound" });
  return (
    <html lang="ar" dir="rtl" className={fontVariables}>
      <body className="flex min-h-dvh flex-col bg-background font-arabic text-foreground">
        <main id="main" className="flex-1">
          <NotFoundView
            eyebrow={t("eyebrow")}
            title={t("title")}
            body={t("body")}
            readout={t("readout")}
            links={
              <>
                <Link href="/ar" className={PRIMARY_LINK}>
                  {t("home")}
                </Link>
                <Link href="/ar/shop" className={SECONDARY_LINK}>
                  {t("shop")}
                </Link>
                <Link href="/en" lang="en" className={SECONDARY_LINK}>
                  {t("otherLanguage")}
                </Link>
              </>
            }
          />
        </main>
      </body>
    </html>
  );
}
