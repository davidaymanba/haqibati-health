import type { Metadata } from "next";
import { getLocale, getTranslations } from "next-intl/server";
import { notFound } from "next/navigation";
import { Suspense } from "react";

import { RichText } from "@/components/site/rich-text";
import { Section } from "@/components/site/section";
import type { TiptapDoc } from "@/db/schema/catalog";
import { getContentBlock } from "@/lib/data/content";
import { localized } from "@/lib/i18n/pick";
import { LEGAL_PAGES, type LegalPage } from "@/lib/site/nav";
import { pageMetadata } from "@/lib/seo/metadata";

export function generateStaticParams() {
  return LEGAL_PAGES.map((page) => ({ page }));
}

function isLegalPage(page: string): page is LegalPage {
  return (LEGAL_PAGES as readonly string[]).includes(page);
}

export async function generateMetadata({
  params,
}: PageProps<"/[locale]/legal/[page]">): Promise<Metadata> {
  const { page } = await params;
  if (!isLegalPage(page)) return {};
  const t = await getTranslations("Legal");
  return pageMetadata({ href: `/legal/${page}`, title: t(page) });
}

async function LegalContent({ params }: { params: PageProps<"/[locale]/legal/[page]">["params"] }) {
  const { page } = await params;
  if (!isLegalPage(page)) notFound();
  const [t, locale, block] = await Promise.all([
    getTranslations("Legal"),
    getLocale(),
    getContentBlock(`legal.${page}`),
  ]);
  const doc = block
    ? (localized(
        { valueAr: block.valueAr, valueEn: block.valueEn },
        "value",
        locale,
      ) as TiptapDoc | null)
    : null;
  return (
    <Section title={t(page)} headingLevel="h1">
      {doc?.content?.length ? (
        <RichText doc={doc} className="max-w-3xl text-muted" />
      ) : (
        // TODO(content): legal texts from the owner, edited in admin (content_blocks "legal.*").
        <p className="text-muted">{t("pending")}</p>
      )}
    </Section>
  );
}

export default function LegalPageRoute({ params }: PageProps<"/[locale]/legal/[page]">) {
  return (
    <Suspense fallback={<div className="min-h-[50vh]" aria-busy="true" />}>
      <LegalContent params={params} />
    </Suspense>
  );
}
