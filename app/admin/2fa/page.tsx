import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";

import { AuthShell } from "@/components/admin/auth-shell";
import { TwoFactorForm } from "@/components/admin/two-factor-form";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations({ locale: "ar", namespace: "Admin" });
  return { title: t("twoFactorTitle") };
}

export default async function AdminTwoFactorPage() {
  const t = await getTranslations({ locale: "ar", namespace: "Admin" });
  return (
    <AuthShell title={t("twoFactorTitle")}>
      <TwoFactorForm />
    </AuthShell>
  );
}
