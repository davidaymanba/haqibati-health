import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { notFound } from "next/navigation";

/**
 * Catch-all for unknown URLs under /ar and /en: hands them to app/[locale]/not-found.tsx, so
 * they get the site's own 404 (with its layout) instead of Next's default page. Specific routes
 * always win over a catch-all; legacy URLs are redirected by proxy.ts before reaching here.
 */
export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("NotFound");
  return { title: t("metaTitle"), robots: { index: false, follow: false } };
}

export default function CatchAll(): never {
  notFound();
}
