import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";

import { SignInForms } from "@/components/site/auth/sign-in-forms";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("Auth");
  return { title: t("signInTitle"), robots: { index: false } };
}

export default async function SignInPage() {
  const t = await getTranslations("Auth");
  return (
    <div className="mx-auto max-w-md px-6 py-16">
      <h1 className="mb-8 text-3xl font-bold">{t("signInTitle")}</h1>
      <SignInForms />
    </div>
  );
}
