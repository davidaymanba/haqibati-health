import { getTranslations } from "next-intl/server";
import Link from "next/link";
import { connection } from "next/server";
import { Suspense } from "react";

import { PulseChart } from "@/components/admin/overview/pulse-chart";
import { OrderStatusBadge } from "@/components/admin/status-badge";
import { Card, EmptyState, Mono, PageHeader, Skeleton } from "@/components/admin/ui/primitives";
import { FormAlert } from "@/components/forms/field";
import { formatDateTime, formatNumber, formatPercent } from "@/lib/admin/format";
import {
  catalogHealth,
  ordersThisMonth,
  recentOrders,
  revenueOverview,
  topProducts,
  upcomingBookings,
} from "@/lib/admin/queries/overview";
import { requireStaff } from "@/lib/auth/guards";
import { can } from "@/lib/auth/permissions";
import { formatSlot } from "@/lib/booking/time";
import { formatSar } from "@/lib/money";

type T = Awaited<ReturnType<typeof getTranslations<"Admin.overview">>>;

function Stat({ label, value, hint }: { label: string; value: string; hint?: React.ReactNode }) {
  return (
    <div className="rounded-lg border border-line bg-surface p-4">
      <p className="text-xs text-muted">{label}</p>
      <p className="mt-1 text-2xl font-bold">{value}</p>
      {hint ? <p className="mt-1 text-xs text-muted">{hint}</p> : null}
    </div>
  );
}

async function StorePulse({ t, now }: { t: T; now: Date }) {
  const [rev, monthOrders, top, recent] = await Promise.all([
    revenueOverview(now),
    ordersThisMonth(now),
    topProducts(now),
    recentOrders(),
  ]);
  const change = rev.pulse.change;
  return (
    <>
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat label={t("today")} value={formatSar(rev.today, "ar")} />
        <Stat label={t("week")} value={formatSar(rev.week, "ar")} />
        <Stat
          label={t("month")}
          value={formatSar(rev.month, "ar")}
          hint={
            change === null
              ? t("noPrevious")
              : t("vsPrevious", { change: formatPercent(change, true) })
          }
        />
        <Stat label={t("allTime")} value={formatSar(rev.allTime, "ar")} />
        <Stat label={t("ordersMonth")} value={formatNumber(monthOrders)} />
        <Stat label={t("ordersAll")} value={formatNumber(rev.paidOrders)} />
        <Stat
          label={t("conversion")}
          value={rev.conversion === null ? "—" : formatPercent(rev.conversion)}
          hint={t("conversionHint")}
        />
      </div>

      <Card title={t("pulseTitle")} className="mt-4">
        <PulseChart series={rev.series} status={rev.pulse.status} />
      </Card>

      <div className="mt-4 grid gap-4 lg:grid-cols-2">
        <Card title={t("topProducts")}>
          {top.length === 0 ? (
            <EmptyState title={t("noSales")} />
          ) : (
            <ol className="space-y-2 text-sm">
              {top.map((p) => (
                <li
                  key={`${p.productId}-${p.title}`}
                  className="flex items-center justify-between gap-3"
                >
                  <span className="truncate">{p.title}</span>
                  <span className="shrink-0 text-muted">
                    {t("sold", { n: formatNumber(p.sold) })} · {formatSar(p.revenue, "ar")}
                  </span>
                </li>
              ))}
            </ol>
          )}
        </Card>
        <Card
          title={t("recentOrders")}
          actions={
            <Link href="/admin/orders" className="text-sm text-vital-green hover:underline">
              {t("viewAll")}
            </Link>
          }
        >
          {recent.length === 0 ? (
            <EmptyState title={t("noOrders")} />
          ) : (
            <ul className="space-y-2 text-sm">
              {recent.map((o) => (
                <li key={o.id} className="flex items-center gap-3">
                  <Link href={`/admin/orders/${o.id}`} className="hover:underline">
                    <Mono>{o.number}</Mono>
                  </Link>
                  <span className="truncate text-muted">{o.name}</span>
                  <span className="ms-auto shrink-0">{formatSar(o.total, "ar")}</span>
                  <OrderStatusBadge status={o.status} />
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>
    </>
  );
}

async function Bookings({ t, now }: { t: T; now: Date }) {
  const rows = await upcomingBookings(now);
  return (
    <Card
      title={t("upcomingBookings")}
      className="mt-4"
      actions={
        <Link href="/admin/bookings" className="text-sm text-vital-green hover:underline">
          {t("viewAll")}
        </Link>
      }
    >
      {rows.length === 0 ? (
        <EmptyState title={t("noBookings")} />
      ) : (
        <ul className="space-y-2 text-sm">
          {rows.map((b) => (
            <li key={b.id} className="flex flex-wrap items-center gap-x-3 gap-y-1">
              <Link href={`/admin/bookings/${b.id}`} className="font-medium hover:underline">
                {formatSlot(b.startsAt, "ar")}
              </Link>
              <span className="text-muted">{b.name}</span>
              {b.topic ? <span className="truncate text-muted">— {b.topic}</span> : null}
              {!b.meetingLink ? (
                <span className="ms-auto text-xs text-warn-amber">{t("noMeetingLink")}</span>
              ) : null}
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}

async function CatalogHealth({ t }: { t: T }) {
  const h = await catalogHealth();
  return (
    <div className="mt-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
      <Stat label={t("published")} value={formatNumber(h.published)} />
      <Stat label={t("drafts")} value={formatNumber(h.drafts)} />
      <Stat label={t("missingTranslation")} value={formatNumber(h.missingTranslation)} />
      <Stat
        label={t("withoutFiles")}
        value={formatNumber(h.withoutFiles)}
        hint={t("withoutFilesHint")}
      />
    </div>
  );
}

async function Overview({ searchParams }: PageProps<"/admin">) {
  const { role } = await requireStaff({ permission: "dashboard:view" });
  await connection();
  const { error } = await searchParams;
  const tAdmin = await getTranslations({ locale: "ar", namespace: "Admin" });
  const t = await getTranslations({ locale: "ar", namespace: "Admin.overview" });
  const now = new Date();
  // Editors see no orders or customer data (§8): catalogue health only.
  const money = can(role, "orders:manage");
  return (
    <>
      <FormAlert message={error === "forbidden" ? tAdmin("errors.forbidden") : null} />
      <PageHeader title={tAdmin("nav.overview")} description={t("subtitle")} />
      {money ? <StorePulse t={t} now={now} /> : null}
      {can(role, "bookings:manage") ? <Bookings t={t} now={now} /> : null}
      <CatalogHealth t={t} />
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
