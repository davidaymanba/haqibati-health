import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { notFound } from "next/navigation";
import { Suspense } from "react";

import { Section } from "@/components/site/section";
import { Link } from "@/i18n/navigation";
import { parseShareRate, zoneOf } from "@/lib/cpr/rate";
import { pageMetadata } from "@/lib/seo/metadata";

/** Share target of the CPR rhythm test (/rhythm/110): never indexed; the OG card is the point. */
export async function generateMetadata({
  params,
}: PageProps<"/[locale]/rhythm/[rate]">): Promise<Metadata> {
  const { rate: segment } = await params;
  const rate = parseShareRate(segment);
  const [t, cpr] = await Promise.all([getTranslations("Rhythm"), getTranslations("Cpr")]);
  if (rate === null) return { robots: { index: false, follow: false } };
  return pageMetadata({
    href: `/rhythm/${rate}`,
    title: t("heading", { rate }),
    description: `${cpr(`zones.${zoneOf(rate)}`)}. ${t("body")}`,
    noindex: true,
    ownImage: true,
  });
}

export default function RhythmPage({ params }: PageProps<"/[locale]/rhythm/[rate]">) {
  return (
    <Suspense>
      <RhythmContent params={params} />
    </Suspense>
  );
}

async function RhythmContent({
  params,
}: {
  params: PageProps<"/[locale]/rhythm/[rate]">["params"];
}) {
  const { rate: segment } = await params;
  const rate = parseShareRate(segment);
  if (rate === null) notFound();
  const [t, cpr] = await Promise.all([getTranslations("Rhythm"), getTranslations("Cpr")]);
  const zone = zoneOf(rate);

  return (
    <Section eyebrow={t("eyebrow")} title={t("heading", { rate })} headingLevel="h1">
      <div className="max-w-2xl space-y-6">
        <p
          className={`text-2xl font-semibold ${zone === "good" ? "text-vital-green" : "text-warn-amber"}`}
        >
          {cpr(`zones.${zone}`)}
        </p>
        <p className="text-lg text-muted">{t("body")}</p>
        <div className="flex flex-wrap gap-4">
          <Link
            href={{ pathname: "/", hash: "cpr" }}
            className="rounded-md bg-pulse-red px-6 py-3 font-medium text-white hover:bg-pulse-deep"
          >
            {t("cta")}
          </Link>
          <Link
            href="/quiz/bls"
            className="rounded-md border border-line px-6 py-3 hover:bg-surface"
          >
            {cpr("quizCta")}
          </Link>
        </div>
        <p className="text-sm text-muted">{cpr("disclaimer")}</p>
      </div>
    </Section>
  );
}
