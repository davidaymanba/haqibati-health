import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { redirect } from "next/navigation";
import { Suspense } from "react";

import { AuthShell } from "@/components/admin/auth-shell";
import { TwoFactorSetup } from "@/components/admin/two-factor-setup";
import { requireStaff } from "@/lib/auth/guards";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations({ locale: "ar", namespace: "Admin" });
  return { title: t("setupTitle") };
}

async function SetupGate() {
  const { session } = await requireStaff({ allowWithout2fa: true });
  if (session.user.twoFactorEnabled) redirect("/admin");
  return <TwoFactorSetup />;
}

export default async function AdminTwoFactorSetupPage() {
  const t = await getTranslations({ locale: "ar", namespace: "Admin" });
  return (
    <AuthShell title={t("setupTitle")}>
      <Suspense>
        <SetupGate />
      </Suspense>
    </AuthShell>
  );
}
