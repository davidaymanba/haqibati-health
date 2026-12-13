import { CalendarCog } from "lucide-react";
import { getTranslations } from "next-intl/server";
import Link from "next/link";
import { connection } from "next/server";
import { Suspense } from "react";

import { SlotToggle } from "@/components/admin/bookings/slot-toggle";
import {
  Badge,
  Card,
  cx,
  LinkButton,
  PageHeader,
  Skeleton,
} from "@/components/admin/ui/primitives";
import {
  type CalendarDay,
  type CalendarView,
  type SlotKind,
  shiftPeriod,
} from "@/lib/admin/calendar";
import {
  formatDateTime,
  formatDayKey,
  formatDayLong,
  formatMonthYear,
  formatNumber,
  formatTimeOfDay,
  weekdayName,
} from "@/lib/admin/format";
import { firstValues } from "@/lib/admin/pagination";
import { bookingAttention, bookingCalendar } from "@/lib/admin/queries/bookings";
import { requireStaff } from "@/lib/auth/guards";
import { riyadhDay } from "@/lib/booking/time";

const KIND_STYLE: Record<SlotKind, string> = {
  open: "border-vital-green/40 bg-vital-green/5",
  held: "border-warn-amber/50 bg-warn-amber/10",
  booked: "border-pulse-red/50 bg-pulse-red/10",
  blocked: "border-line bg-surface-2 text-muted line-through decoration-muted/50",
  past: "border-line text-muted opacity-60",
};
const KIND_TONE = {
  open: "green",
  held: "amber",
  booked: "red",
  blocked: "neutral",
  past: "neutral",
} as const;

function parseView(raw: Record<string, string | undefined>, today: string) {
  const view: CalendarView = raw.view === "month" ? "month" : "week";
  const day =
    raw.date && /^\d{4}-\d{2}-\d{2}$/.test(raw.date) && !Number.isNaN(Date.parse(raw.date))
      ? raw.date
      : today;
  return { view, day };
}

function href(view: CalendarView, day: string) {
  return `/admin/bookings?view=${view}&date=${day}`;
}

async function WeekView({ days, today }: { days: CalendarDay[]; today: string }) {
  const t = await getTranslations({ locale: "ar", namespace: "Admin" });
  return (
    <ol className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4 2xl:grid-cols-7">
      {days.map((d) => (
        <li
          key={d.day}
          className={cx(
            "min-h-32 rounded-lg border border-line bg-surface p-2",
            d.day === today && "ring-2 ring-vital-green/60",
          )}
        >
          <h2 className="mb-2 text-sm font-bold">
            {formatDayLong(d.day)}
            {d.day === today ? <span className="sr-only"> ({t("bookings.today")})</span> : null}
          </h2>
          {d.entries.length === 0 ? (
            <p className="text-xs text-muted">{t("bookings.noHours")}</p>
          ) : (
            <ul className="space-y-1.5">
              {d.entries.map((e) => {
                const time = formatTimeOfDay(e.startsAt);
                const iso = e.startsAt.toISOString();
                return (
                  <li
                    key={iso}
                    className={cx("rounded-md border px-2 py-1 text-xs", KIND_STYLE[e.kind])}
                  >
                    <div className="flex items-center justify-between gap-1">
                      <span className="font-medium">{time}</span>
                      {e.kind === "open" || e.kind === "blocked" ? (
                        <SlotToggle startsAt={iso} blocked={e.kind === "blocked"} label={time} />
                      ) : (
                        <span className="sr-only">{t(`bookings.kind.${e.kind}`)}</span>
                      )}
                    </div>
                    {e.booking ? (
                      <Link
                        href={`/admin/bookings/${e.booking.id}`}
                        className="mt-0.5 block truncate font-medium text-foreground hover:underline"
                      >
                        {e.booking.name ?? t("bookings.customer")} ·{" "}
                        {t(`bookingStatus.${e.booking.status}`)}
                      </Link>
                    ) : e.kind === "held" ? (
                      <span className="text-muted">{t("bookings.kind.held")}</span>
                    ) : null}
                  </li>
                );
              })}
            </ul>
          )}
        </li>
      ))}
    </ol>
  );
}

async function MonthView({
  days,
  month,
  today,
}: {
  days: CalendarDay[];
  month: string;
  today: string;
}) {
  const t = await getTranslations({ locale: "ar", namespace: "Admin" });
  return (
    <div>
      <div
        className="mb-1 hidden grid-cols-7 gap-1 text-center text-xs text-muted md:grid"
        aria-hidden
      >
        {Array.from({ length: 7 }, (_, i) => (
          <span key={i}>{weekdayName(i)}</span>
        ))}
      </div>
      <ol className="grid grid-cols-2 gap-1 sm:grid-cols-4 md:grid-cols-7">
        {days.map((d) => {
          const counts = (k: SlotKind) => d.entries.filter((e) => e.kind === k).length;
          const booked = counts("booked");
          const held = counts("held");
          const open = counts("open");
          const inMonth = d.day.startsWith(month);
          return (
            <li key={d.day} className={cx(!inMonth && "max-md:hidden")}>
              <Link
                href={href("week", d.day)}
                className={cx(
                  "flex h-full min-h-20 flex-col gap-1 rounded-md border border-line bg-surface p-2 text-xs hover:bg-surface-2",
                  !inMonth && "opacity-50",
                  d.day === today && "ring-2 ring-vital-green/60",
                )}
              >
                <span className="text-sm font-bold">{formatDayKey(d.day)}</span>
                {booked > 0 ? (
                  <span className="text-pulse-red">
                    {t("bookings.countBooked", { n: formatNumber(booked) })}
                  </span>
                ) : null}
                {held > 0 ? (
                  <span className="text-warn-amber">
                    {t("bookings.countHeld", { n: formatNumber(held) })}
                  </span>
                ) : null}
                {open > 0 ? (
                  <span className="text-muted">
                    {t("bookings.countOpen", { n: formatNumber(open) })}
                  </span>
                ) : null}
              </Link>
            </li>
          );
        })}
      </ol>
    </div>
  );
}

async function Attention() {
  const t = await getTranslations({ locale: "ar", namespace: "Admin" });
  const { lost, outcome } = await bookingAttention();
  if (lost.length === 0 && outcome.length === 0) return null;
  return (
    <div className="mb-4 grid gap-4 lg:grid-cols-2">
      {lost.length > 0 ? (
        <Card title={t("bookings.lostTitle")}>
          <p className="mb-2 text-sm text-muted">{t("bookings.lostHint")}</p>
          <ul className="divide-y divide-line text-sm">
            {lost.map((l) => (
              <li key={l.bookingId} className="flex items-center justify-between gap-3 py-2">
                <span>
                  {l.name} · {formatDateTime(l.startsAt)}
                </span>
                <Link
                  href={`/admin/bookings/${l.bookingId}`}
                  className="text-vital-green hover:underline"
                >
                  {t("bookings.resolve")}
                </Link>
              </li>
            ))}
          </ul>
        </Card>
      ) : null}
      {outcome.length > 0 ? (
        <Card title={t("bookings.outcomeTitle")}>
          <ul className="divide-y divide-line text-sm">
            {outcome.map((o) => (
              <li key={o.bookingId} className="flex items-center justify-between gap-3 py-2">
                <span>
                  {o.name ?? t("bookings.customer")} · {formatDateTime(o.startsAt)}
                </span>
                <Link
                  href={`/admin/bookings/${o.bookingId}`}
                  className="text-vital-green hover:underline"
                >
                  {t("bookings.recordOutcome")}
                </Link>
              </li>
            ))}
          </ul>
        </Card>
      ) : null}
    </div>
  );
}

async function Calendar({ searchParams }: PageProps<"/admin/bookings">) {
  await requireStaff({ permission: "bookings:manage" });
  await connection();
  const t = await getTranslations({ locale: "ar", namespace: "Admin" });
  const today = riyadhDay(new Date());
  const { view, day } = parseView(firstValues(await searchParams), today);
  const { days } = await bookingCalendar(view, day);
  const booked = days.reduce((n, d) => n + d.entries.filter((e) => e.kind === "booked").length, 0);
  const title =
    view === "month"
      ? formatMonthYear(day)
      : `${formatDayKey(days[0]!.day)} – ${formatDayKey(days[days.length - 1]!.day)}`;

  return (
    <>
      <Suspense fallback={null}>
        <Attention />
      </Suspense>
      <nav
        aria-label={t("bookings.calendarNav")}
        className="mb-3 flex flex-wrap items-center gap-2"
      >
        <LinkButton href={href(view, shiftPeriod(view, day, -1))}>
          {view === "week" ? t("bookings.prevWeek") : t("bookings.prevMonth")}
        </LinkButton>
        <LinkButton href={href(view, today)}>{t("bookings.today")}</LinkButton>
        <LinkButton href={href(view, shiftPeriod(view, day, 1))}>
          {view === "week" ? t("bookings.nextWeek") : t("bookings.nextMonth")}
        </LinkButton>
        <h2 className="ms-2 text-lg font-bold" aria-live="polite">
          {title}
        </h2>
        <Badge tone="red">{t("bookings.countBooked", { n: formatNumber(booked) })}</Badge>
        <div className="ms-auto flex gap-1" role="group" aria-label={t("bookings.view")}>
          {(["week", "month"] as const).map((v) => (
            <LinkButton
              key={v}
              href={href(v, day)}
              variant={v === view ? "primary" : "secondary"}
              aria-current={v === view ? "page" : undefined}
            >
              {t(`bookings.views.${v}`)}
            </LinkButton>
          ))}
        </div>
      </nav>
      <ul className="mb-3 flex flex-wrap gap-2 text-xs" aria-label={t("bookings.legend")}>
        {(["open", "held", "booked", "blocked"] as const).map((k) => (
          <li key={k}>
            <Badge tone={KIND_TONE[k]}>{t(`bookings.kind.${k}`)}</Badge>
          </li>
        ))}
      </ul>
      {view === "week" ? (
        <WeekView days={days} today={today} />
      ) : (
        <MonthView days={days} month={day.slice(0, 7)} today={today} />
      )}
      <p className="mt-3 text-xs text-muted">{t("bookings.timezoneNote")}</p>
    </>
  );
}

export default async function BookingsPage(props: PageProps<"/admin/bookings">) {
  const t = await getTranslations({ locale: "ar", namespace: "Admin" });
  return (
    <>
      <PageHeader
        title={t("nav.bookings")}
        actions={
          <LinkButton href="/admin/bookings/availability">
            <CalendarCog aria-hidden className="size-4" />
            {t("bookings.availability")}
          </LinkButton>
        }
      />
      <Suspense fallback={<Skeleton className="h-96" />}>
        <Calendar {...props} />
      </Suspense>
    </>
  );
}
