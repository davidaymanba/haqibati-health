import { getTranslations } from "next-intl/server";
import { Suspense } from "react";

import { FormAlert } from "@/components/forms/field";
import { PageHeader, Skeleton } from "@/components/admin/ui/primitives";
import { requireStaff } from "@/lib/auth/guards";

async function Overview({ searchParams }: PageProps<"/admin">) {
  await requireStaff({ permission: "dashboard:view" });
  const { error } = await searchParams;
  const t = await getTranslations({ locale: "ar", namespace: "Admin" });
  return (
    <>
      <FormAlert message={error === "forbidden" ? t("errors.forbidden") : null} />
      <PageHeader title={t("nav.overview")} />
    </>
  );
}

export default function AdminHomePage(props: PageProps<"/admin">) {
  return (
    <Suspense fallback={<Skeleton className="h-96" />}>
      <Overview {...props} />
    </Suspense>
  );
}
