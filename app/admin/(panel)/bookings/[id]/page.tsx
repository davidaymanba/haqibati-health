import { getTranslations } from "next-intl/server";
import Link from "next/link";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { Suspense } from "react";
import { z } from "zod";

import {
  MeetingLinkForm,
  OutcomeButtons,
  RescheduleForm,
  type SlotOption,
} from "@/components/admin/bookings/booking-actions";
import { BookingStatusBadge, OrderStatusBadge } from "@/components/admin/status-badge";
import { Card, EmptyState, Mono, Skeleton } from "@/components/admin/ui/primitives";
import { auditLabel } from "@/lib/admin/audit-label";
import { formatDateTime, formatDayLong, formatTimeOfDay } from "@/lib/admin/format";
import { getBookingDetail, rescheduleOptions } from "@/lib/admin/queries/bookings";
import { requireStaff } from "@/lib/auth/guards";
import { formatSlot } from "@/lib/booking/time";

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex justify-between gap-4 py-1.5 text-sm">
      <dt className="text-muted">{label}</dt>
      <dd className="text-end">{children}</dd>
    </div>
  );
}

async function Detail({ params }: PageProps<"/admin/bookings/[id]">) {
  await requireStaff({ permission: "bookings:manage" });
  await connection();
  const { id } = await params;
  if (!z.uuid().safeParse(id).success) notFound();
  const b = await getBookingDetail(id);
  if (!b) notFound();
  const t = await getTranslations({ locale: "ar", namespace: "Admin" });
  const now = new Date();
  const lostSlot = b.status === "pending" && b.orderStatus === "paid";
  const canMove = b.status === "confirmed" || lostSlot;
  const started = b.startsAt.getTime() <= now.getTime();
  const groups: SlotOption[] = canMove
    ? (await rescheduleOptions(now)).map((g) => ({
        day: g.day,
        dayLabel: formatDayLong(g.day),
        options: g.starts.map((s) => ({ value: s.toISOString(), label: formatTimeOfDay(s) })),
      }))
    : [];

  return (
    <div className="space-y-4">
      <header className="flex flex-wrap items-center gap-3">
        <h1 className="text-2xl font-bold">
          {t("bookings.detailTitle", { name: b.name ?? t("bookings.customer") })}
        </h1>
        <BookingStatusBadge status={b.status} />
      </header>
      {lostSlot ? (
        <p
          role="alert"
          className="rounded-md border border-pulse-red/40 bg-pulse-red/10 p-3 text-sm"
        >
          {t("bookings.lostDetail")}
        </p>
      ) : null}

      <div className="grid gap-4 lg:grid-cols-3">
        <Card title={t("bookings.session")}>
          <dl>
            <Row label={t("bookings.when")}>{formatSlot(b.startsAt, "ar")}</Row>
            <Row label={t("bookings.until")}>{formatTimeOfDay(b.endsAt)}</Row>
            <Row label={t("bookings.topic")}>{b.topic ?? "—"}</Row>
            <Row label={t("bookings.meetingLink")}>
              {b.meetingLink ? (
                <a
                  href={b.meetingLink}
                  target="_blank"
                  rel="noreferrer"
                  className="hover:underline"
                >
                  <Mono>{t("bookings.open")}</Mono>
                </a>
              ) : (
                "—"
              )}
            </Row>
          </dl>
          {b.notes ? (
            <p className="mt-2 text-sm whitespace-pre-line text-muted">{b.notes}</p>
          ) : null}
        </Card>
        <Card title={t("orders.customer")}>
          <dl>
            <Row label={t("orders.name")}>{b.name ?? "—"}</Row>
            <Row label={t("orders.email")}>
              {b.email ? (
                b.userId && b.customerRole === "customer" ? (
                  <Link href={`/admin/customers/${b.userId}`} className="hover:underline">
                    <Mono>{b.email}</Mono>
                  </Link>
                ) : (
                  <Mono>{b.email}</Mono>
                )
              ) : (
                "—"
              )}
            </Row>
            <Row label={t("orders.phone")}>{b.phone ? <Mono>{b.phone}</Mono> : "—"}</Row>
            <Row label={t("orders.locale")}>{b.locale === "en" ? "English" : "العربية"}</Row>
          </dl>
        </Card>
        <Card title={t("bookings.order")}>
          {b.orderId ? (
            <dl>
              <Row label={t("orders.number")}>
                <Link href={`/admin/orders/${b.orderId}`} className="hover:underline">
                  <Mono>{b.orderNumber}</Mono>
                </Link>
              </Row>
              <Row label={t("orders.status")}>
                {b.orderStatus ? <OrderStatusBadge status={b.orderStatus} /> : "—"}
              </Row>
            </dl>
          ) : (
            <p className="text-sm text-muted">—</p>
          )}
        </Card>
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        {b.status === "confirmed" ? (
          <Card title={t("bookings.meetingLink")}>
            <MeetingLinkForm id={b.id} initial={b.meetingLink} />
          </Card>
        ) : null}
        {canMove ? (
          <Card title={lostSlot ? t("bookings.resolve") : t("bookings.reschedule")}>
            <RescheduleForm id={b.id} groups={groups} />
          </Card>
        ) : null}
        {started && (b.status === "confirmed" || b.status === "done" || b.status === "no_show") ? (
          <Card title={t("bookings.outcome")}>
            <OutcomeButtons id={b.id} status={b.status} />
          </Card>
        ) : null}
      </div>

      <Card title={t("orders.history")}>
        {b.history.length === 0 ? (
          <EmptyState title={t("orders.noHistory")} />
        ) : (
          <ul className="space-y-2 text-sm">
            {b.history.map((h) => (
              <li key={h.id}>
                <span className="font-medium">{auditLabel(t, h.action)}</span>
                <span className="text-muted">
                  {" "}
                  — {h.actor ?? t("orders.system")} · {formatDateTime(h.createdAt)}
                </span>
              </li>
            ))}
          </ul>
        )}
      </Card>
    </div>
  );
}

export default function BookingPage(props: PageProps<"/admin/bookings/[id]">) {
  return (
    <Suspense fallback={<Skeleton className="h-96" />}>
      <Detail {...props} />
    </Suspense>
  );
}
