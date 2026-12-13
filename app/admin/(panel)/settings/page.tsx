import { getTranslations } from "next-intl/server";
import { connection } from "next/server";
import { Suspense } from "react";

import { SettingsForm } from "@/components/admin/team/settings-form";
import { Badge, Card, Mono, PageHeader, Skeleton } from "@/components/admin/ui/primitives";
import { db } from "@/db";
import { siteSettings } from "@/db/schema";
import { requireStaff } from "@/lib/auth/guards";
import { can } from "@/lib/auth/permissions";
import { env } from "@/lib/env";
import { parseSettings, SOCIAL_NETWORKS } from "@/lib/settings/schema";

async function Settings() {
  const { role } = await requireStaff({ permission: "settings:manage" });
  await connection();
  const t = await getTranslations({ locale: "ar", namespace: "Admin" });
  const { settings: s } = parseSettings(
    await db.select({ key: siteSettings.key, value: siteSettings.value }).from(siteSettings),
  );
  return (
    <div className="space-y-4">
      <Card title={t("settings.site")}>
        <SettingsForm
          initial={{
            phone: s["contact.phone"] ?? "",
            whatsapp: s["contact.whatsapp"] ?? "",
            email: s["contact.email"] ?? "",
            social: Object.fromEntries(
              SOCIAL_NETWORKS.map((n) => [n, s.social?.[n] ?? ""]),
            ) as Record<(typeof SOCIAL_NETWORKS)[number], string>,
            announcement: {
              enabled: Boolean(s.announcement),
              textAr: s.announcement?.textAr ?? "",
              textEn: s.announcement?.textEn ?? "",
              href: s.announcement?.href ?? "",
            },
          }}
        />
      </Card>
      <Card title={t("settings.system")}>
        <p className="mb-3 text-sm text-muted">{t("settings.systemHint")}</p>
        <dl className="space-y-2 text-sm">
          <div className="flex justify-between gap-4">
            <dt className="text-muted">{t("settings.paymentMode")}</dt>
            <dd>
              {can(role, "payments:manage") ? (
                env.PAYMOB_MODE === "live" ? (
                  <Badge tone="green">{t("settings.live")}</Badge>
                ) : (
                  <Badge tone="amber">{t("settings.test")}</Badge>
                )
              ) : (
                <span className="text-muted">{t("settings.ownerOnly")}</span>
              )}
            </dd>
          </div>
          <div className="flex justify-between gap-4">
            <dt className="text-muted">{t("settings.sender")}</dt>
            <dd>
              <Mono>{env.EMAIL_FROM}</Mono>
            </dd>
          </div>
        </dl>
      </Card>
    </div>
  );
}

export default async function SettingsPage() {
  const t = await getTranslations({ locale: "ar", namespace: "Admin" });
  return (
    <>
      <PageHeader title={t("nav.settings")} />
      <Suspense fallback={<Skeleton className="h-96" />}>
        <Settings />
      </Suspense>
    </>
  );
}
