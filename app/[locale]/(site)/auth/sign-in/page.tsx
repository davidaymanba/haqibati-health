import type { Metadata } from "next";
import { NextIntlClientProvider } from "next-intl";
import { getTranslations } from "next-intl/server";
import { Suspense } from "react";

import { SignInForms } from "@/components/site/auth/sign-in-forms";
import { clientMessages } from "@/lib/i18n/client-messages";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("Auth");
  return { title: t("signInTitle"), robots: { index: false } };
}

export default async function SignInPage() {
  const t = await getTranslations("Auth");
  return (
    <div className="mx-auto max-w-md px-6 py-16">
      <h1 className="mb-8 text-3xl font-bold">{t("signInTitle")}</h1>
      <NextIntlClientProvider messages={await clientMessages("Common", "Auth")}>
        {/* Reads ?next= and ?email= (useSearchParams), so it renders inside Suspense. */}
        <Suspense fallback={<div className="min-h-96" />}>
          <SignInForms />
        </Suspense>
      </NextIntlClientProvider>
    </div>
  );
}
