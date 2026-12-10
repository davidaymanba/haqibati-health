import { getTranslations } from "next-intl/server";
import { Suspense } from "react";

import { AdminSignOutButton } from "@/components/admin/sign-out-button";
import { FormAlert } from "@/components/forms/field";
import { requireStaff } from "@/lib/auth/guards";

async function Welcome({ searchParams }: PageProps<"/admin">) {
  const { session, role } = await requireStaff({ permission: "dashboard:view" });
  const { error } = await searchParams;
  const t = await getTranslations({ locale: "ar", namespace: "Admin" });
  return (
    <div className="space-y-6">
      <FormAlert message={error === "forbidden" ? t("errors.forbidden") : null} />
      <h1 className="text-3xl font-bold">{t("welcome", { name: session.user.name })}</h1>
      <p className="text-muted">{t("roleLabel", { role: t(`roles.${role}`) })}</p>
      <p className="text-muted">{t("placeholder")}</p>
      <AdminSignOutButton />
    </div>
  );
}

// Phase 1 placeholder. The "Store Pulse" overview arrives in Phase 5.
export default function AdminHomePage(props: PageProps<"/admin">) {
  return (
    <main className="mx-auto max-w-4xl px-6 py-16">
      <Suspense>
        <Welcome {...props} />
      </Suspense>
    </main>
  );
}
