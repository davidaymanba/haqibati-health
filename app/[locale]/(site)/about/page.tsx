import type { Metadata } from "next";
import { getLocale, getTranslations } from "next-intl/server";

import { Section } from "@/components/site/section";
import { Link } from "@/i18n/navigation";
import { BRAND } from "@/lib/brand";
import { pageMetadata } from "@/lib/seo/metadata";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("About");
  return pageMetadata({ href: "/about", title: t("title"), description: t("metaDescription") });
}

/** TODO(content): biography, credentials and photo from the owner (CONTENT_TODO.md). */
export default async function AboutPage() {
  const [t, locale] = await Promise.all([getTranslations("About"), getLocale()]);
  return (
    <Section title={t("title")} intro={t("intro", { brand: BRAND[locale] })} headingLevel="h1">
      <p className="max-w-2xl rounded-2xl border border-dashed border-line p-6 text-muted">
        {t("pending")}
      </p>
      <Link
        href="/consultation"
        className="mt-8 inline-flex rounded-md bg-pulse-red px-6 py-3 font-medium text-white hover:bg-pulse-deep"
      >
        {t("cta")}
      </Link>
    </Section>
  );
}
