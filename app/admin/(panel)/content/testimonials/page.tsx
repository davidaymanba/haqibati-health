import { getTranslations } from "next-intl/server";
import { connection } from "next/server";
import { Suspense } from "react";

import { TestimonialsManager } from "@/components/admin/content/testimonials-manager";
import { Card, Skeleton } from "@/components/admin/ui/primitives";
import { formatDate } from "@/lib/admin/format";
import { testimonialsForEdit } from "@/lib/admin/queries/content";
import { requireStaff } from "@/lib/auth/guards";

async function Testimonials() {
  await requireStaff({ permission: "content:manage" });
  await connection();
  const t = await getTranslations({ locale: "ar", namespace: "Admin" });
  const rows = await testimonialsForEdit();
  return (
    <Card title={t("content.tabs.testimonials")}>
      <p className="mb-4 text-sm text-muted">{t("content.testimonials.hint")}</p>
      <TestimonialsManager
        key={rows.map((r) => `${r.id}:${r.updatedAt.getTime()}`).join()}
        rows={rows.map((r) => ({
          id: r.id,
          name: r.name,
          roleAr: r.roleAr ?? "",
          roleEn: r.roleEn ?? "",
          quoteAr: r.quoteAr,
          quoteEn: r.quoteEn ?? "",
          photo: r.photo,
          consent: r.consentConfirmedAt !== null,
          consentLabel: r.consentConfirmedAt
            ? t("content.testimonials.consentOn", { date: formatDate(r.consentConfirmedAt) })
            : null,
          isPublished: r.isPublished,
        }))}
      />
    </Card>
  );
}

export default function TestimonialsPage() {
  return (
    <Suspense fallback={<Skeleton className="h-64" />}>
      <Testimonials />
    </Suspense>
  );
}
