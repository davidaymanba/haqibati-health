import type { Metadata } from "next";
import { NextIntlClientProvider } from "next-intl";
import { getLocale, getTranslations } from "next-intl/server";
import { Suspense } from "react";

import { SignOutButton } from "@/components/site/auth/sign-out-button";
import { requireSession } from "@/lib/auth/guards";
import { clientMessages } from "@/lib/i18n/client-messages";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("Auth");
  return { title: t("accountTitle"), robots: { index: false } };
}

async function AccountDetails() {
  const locale = await getLocale();
  const t = await getTranslations("Auth");
  const { user } = await requireSession(locale);
  return (
    <div className="space-y-6">
      <p>{t("signedInAs", { email: user.email })}</p>
      <NextIntlClientProvider messages={await clientMessages("Common", "Auth")}>
        <SignOutButton />
      </NextIntlClientProvider>
    </div>
  );
}

// Phase 1: proves the customer session. Orders, downloads, videos and bookings arrive in Phase 4.
export default async function AccountPage() {
  const t = await getTranslations("Auth");
  return (
    <div className="mx-auto max-w-2xl px-6 py-16">
      <h1 className="mb-8 text-3xl font-bold">{t("accountTitle")}</h1>
      <Suspense>
        <AccountDetails />
      </Suspense>
    </div>
  );
}
