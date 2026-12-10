import type { Metadata } from "next";
import { NextIntlClientProvider } from "next-intl";
import { getTranslations } from "next-intl/server";

import { SignUpForm } from "@/components/site/auth/sign-up-form";
import { clientMessages } from "@/lib/i18n/client-messages";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("Auth");
  return { title: t("signUpTitle"), robots: { index: false } };
}

export default async function SignUpPage() {
  const t = await getTranslations("Auth");
  return (
    <div className="mx-auto max-w-md px-6 py-16">
      <h1 className="mb-8 text-3xl font-bold">{t("signUpTitle")}</h1>
      <NextIntlClientProvider messages={await clientMessages("Common", "Auth")}>
        <SignUpForm />
      </NextIntlClientProvider>
    </div>
  );
}
