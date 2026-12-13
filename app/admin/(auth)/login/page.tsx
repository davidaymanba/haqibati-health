import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { Suspense } from "react";

import { AuthShell } from "@/components/admin/auth-shell";
import { AdminLoginForm } from "@/components/admin/login-form";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations({ locale: "ar", namespace: "Admin" });
  return { title: t("loginTitle") };
}

async function LoginWithNotice({ searchParams }: PageProps<"/admin/login">) {
  const { error } = await searchParams;
  const notice =
    error === "forbidden" || error === "expired" || error === "invited" ? error : undefined;
  return <AdminLoginForm notice={notice} />;
}

export default async function AdminLoginPage(props: PageProps<"/admin/login">) {
  const t = await getTranslations({ locale: "ar", namespace: "Admin" });
  return (
    <AuthShell title={t("loginTitle")}>
      <p className="text-sm text-muted">{t("loginHint")}</p>
      <Suspense>
        <LoginWithNotice {...props} />
      </Suspense>
    </AuthShell>
  );
}
