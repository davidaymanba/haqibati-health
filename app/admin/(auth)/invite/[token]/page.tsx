import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { connection } from "next/server";
import { Suspense } from "react";

import { AuthShell } from "@/components/admin/auth-shell";
import { InviteForm } from "@/components/admin/invite-form";
import { findInvite } from "@/lib/admin/team";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations({ locale: "ar", namespace: "Admin.invite" });
  return { title: t("title"), robots: { index: false, follow: false }, referrer: "no-referrer" };
}

async function Invite({ params }: PageProps<"/admin/invite/[token]">) {
  await connection();
  const { token } = await params;
  const t = await getTranslations({ locale: "ar", namespace: "Admin" });
  const invite = /^[A-Za-z0-9_-]{43}$/.test(token) ? await findInvite(token) : null;
  if (!invite) {
    return (
      <p role="alert" className="text-sm text-pulse-red">
        {t("invite.errors.invalidInvite")}
      </p>
    );
  }
  return (
    <>
      <p className="text-sm text-muted">
        {t("invite.intro", { role: t(`roles.${invite.role as "admin"}`) })}
      </p>
      <InviteForm token={token} email={invite.email} />
    </>
  );
}

export default async function InvitePage(props: PageProps<"/admin/invite/[token]">) {
  const t = await getTranslations({ locale: "ar", namespace: "Admin.invite" });
  return (
    <AuthShell title={t("title")}>
      <Suspense>
        <Invite {...props} />
      </Suspense>
    </AuthShell>
  );
}
