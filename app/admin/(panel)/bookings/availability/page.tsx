import { getTranslations } from "next-intl/server";
import { connection } from "next/server";
import { Suspense } from "react";

import { AvailabilityEditor, BlockedDates } from "@/components/admin/bookings/availability-editor";
import { Card, LinkButton, PageHeader, Skeleton } from "@/components/admin/ui/primitives";
import { formatDayLong, weekdayName } from "@/lib/admin/format";
import { availabilityEditorData } from "@/lib/admin/queries/bookings";
import { requireStaff } from "@/lib/auth/guards";
import { MIN_NOTICE_HOURS, BOOKING_WINDOW_DAYS } from "@/lib/booking/slots";
import { hhmm } from "@/lib/validation/admin/bookings";
import { formatNumber } from "@/lib/admin/format";

async function Editors() {
  await requireStaff({ permission: "bookings:manage" });
  await connection();
  const t = await getTranslations({ locale: "ar", namespace: "Admin" });
  const { rules, blocked } = await availabilityEditorData();
  return (
    <div className="space-y-4">
      <Card title={t("availability.weekly")}>
        <p className="mb-3 text-sm text-muted">
          {t("availability.weeklyHint", {
            notice: formatNumber(MIN_NOTICE_HOURS),
            window: formatNumber(BOOKING_WINDOW_DAYS),
          })}
        </p>
        <AvailabilityEditor
          weekdays={Array.from({ length: 7 }, (_, i) => weekdayName(i))}
          initial={rules.map((r) => ({
            weekday: r.weekday,
            start: hhmm(r.startMinute),
            end: hhmm(r.endMinute),
            isActive: r.isActive,
          }))}
        />
      </Card>
      <Card title={t("availability.blocked")}>
        <p className="mb-3 text-sm text-muted">{t("availability.blockedHint")}</p>
        <BlockedDates
          rows={blocked.map((b) => ({
            id: b.id,
            day: b.day,
            label: formatDayLong(b.day),
            reason: b.reason,
          }))}
        />
      </Card>
    </div>
  );
}

export default async function AvailabilityPage() {
  const t = await getTranslations({ locale: "ar", namespace: "Admin" });
  return (
    <>
      <PageHeader
        title={t("availability.title")}
        actions={<LinkButton href="/admin/bookings">{t("availability.back")}</LinkButton>}
      />
      <Suspense fallback={<Skeleton className="h-96" />}>
        <Editors />
      </Suspense>
    </>
  );
}
