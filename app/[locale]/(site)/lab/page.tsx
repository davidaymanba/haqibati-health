import type { Metadata } from "next";
import { NextIntlClientProvider } from "next-intl";
import { getTranslations } from "next-intl/server";
import { notFound } from "next/navigation";

import { env } from "@/lib/env";
import { clientMessages } from "@/lib/i18n/client-messages";

import { LabDemos } from "./lab-demos";

/** Internal showcase of the motion primitives (Phase 2). Never indexed; 404 in production unless ENABLE_LAB=1. */
function labEnabled() {
  return env.NODE_ENV !== "production" || env.ENABLE_LAB === "1";
}

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("Lab");
  return { title: t("title"), robots: { index: false, follow: false } };
}

export default async function LabPage() {
  if (!labEnabled()) notFound();
  const t = await getTranslations("Lab");
  return (
    <div className="mx-auto max-w-4xl space-y-6 px-6 py-16">
      <h1 className="text-4xl font-bold">{t("title")}</h1>
      <p className="text-muted">{t("intro")}</p>
      <p className="hidden rounded-md border border-warn-amber/40 bg-warn-amber/10 px-3 py-2 text-sm motion-reduce:block">
        {t("reducedNote")}
      </p>
      <NextIntlClientProvider messages={await clientMessages("Common", "Lab")}>
        <LabDemos />
      </NextIntlClientProvider>
    </div>
  );
}
