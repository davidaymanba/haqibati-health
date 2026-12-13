import { getTranslations } from "next-intl/server";
import { connection } from "next/server";
import { Suspense } from "react";

import { StatsEditor } from "@/components/admin/content/stats-editor";
import { Card, Skeleton } from "@/components/admin/ui/primitives";
import { statsForEdit } from "@/lib/admin/queries/content";
import { requireStaff } from "@/lib/auth/guards";

async function Stats() {
  await requireStaff({ permission: "content:manage" });
  await connection();
  const t = await getTranslations({ locale: "ar", namespace: "Admin" });
  const stats = await statsForEdit();
  return (
    <Card title={t("content.tabs.stats")}>
      <p className="mb-4 text-sm text-muted">{t("content.stats.hint")}</p>
      <StatsEditor
        initial={stats.map((s) => ({
          monitorLabel: s.monitorLabel,
          labelAr: s.labelAr,
          labelEn: s.labelEn ?? "",
          value: String(s.value),
          suffix: s.suffix ?? "",
        }))}
      />
    </Card>
  );
}

export default function StatsPage() {
  return (
    <Suspense fallback={<Skeleton className="h-64" />}>
      <Stats />
    </Suspense>
  );
}
