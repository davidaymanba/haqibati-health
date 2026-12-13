import { getTranslations } from "next-intl/server";
import Link from "next/link";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { Suspense } from "react";
import { z } from "zod";

import { GrantEditor } from "@/components/admin/orders/grant-editor";
import { OrderActions } from "@/components/admin/orders/order-actions";
import { BookingStatusBadge, OrderStatusBadge } from "@/components/admin/status-badge";
import { Badge, Card, EmptyState, Mono, Skeleton } from "@/components/admin/ui/primitives";
import { formatDateTime, formatNumber } from "@/lib/admin/format";
import { auditLabel } from "@/lib/admin/audit-label";
import { getOrderDetail } from "@/lib/admin/queries/orders";
import { requireStaff } from "@/lib/auth/guards";
import { riyadhDay, addDays, formatSlot } from "@/lib/booking/time";
import { formatSar } from "@/lib/money";

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex justify-between gap-4 py-1.5 text-sm">
      <dt className="text-muted">{label}</dt>
      <dd className="text-end">{children}</dd>
    </div>
  );
}

async function Detail({ params }: PageProps<"/admin/orders/[id]">) {
  await requireStaff({ permission: "orders:manage" });
  await connection();
  const { id } = await params;
  if (!z.uuid().safeParse(id).success) notFound();
  const order = await getOrderDetail(id);
  if (!order) notFound();
  const t = await getTranslations({ locale: "ar", namespace: "Admin" });
  const now = new Date();

  return (
    <div className="space-y-4">
      <header className="flex flex-wrap items-center gap-3">
        <h1 className="text-2xl font-bold">
          <Mono>{order.number}</Mono>
        </h1>
        <OrderStatusBadge status={order.status} />
        {order.flag === "slot_taken" ? (
          <Badge tone="red">{t("orders.flags.slot_taken")}</Badge>
        ) : null}
        <div className="ms-auto">
          <OrderActions
            id={order.id}
            status={order.status}
            hasDownloads={order.grants.length > 0 || order.items.length > 0}
          />
        </div>
      </header>
      {order.flag === "slot_taken" ? (
        <p
          role="alert"
          className="rounded-md border border-pulse-red/40 bg-pulse-red/10 p-3 text-sm"
        >
          {t("orders.slotTakenHint")}
        </p>
      ) : null}

      <div className="grid gap-4 lg:grid-cols-3">
        <Card title={t("orders.customer")}>
          <dl>
            <Row label={t("orders.name")}>{order.name}</Row>
            <Row label={t("orders.email")}>
              {order.userId && order.customerRole === "customer" ? (
                <Link href={`/admin/customers/${order.userId}`} className="hover:underline">
                  <Mono>{order.email}</Mono>
                </Link>
              ) : (
                <Mono>{order.email}</Mono>
              )}
            </Row>
            <Row label={t("orders.phone")}>{order.phone ? <Mono>{order.phone}</Mono> : "—"}</Row>
            <Row label={t("orders.locale")}>{order.locale === "en" ? "English" : "العربية"}</Row>
          </dl>
        </Card>
        <Card title={t("orders.summary")}>
          <dl>
            <Row label={t("orders.subtotal")}>{formatSar(order.subtotal, "ar")}</Row>
            <Row label={t("orders.discount")}>{formatSar(order.discount, "ar")}</Row>
            <Row label={t("orders.total")}>
              <strong>{formatSar(order.total, "ar")}</strong>
            </Row>
            <Row label={t("orders.date")}>{formatDateTime(order.createdAt)}</Row>
            <Row label={t("orders.paidAt")}>{formatDateTime(order.paidAt)}</Row>
          </dl>
        </Card>
        <Card title={t("orders.payment")}>
          {order.payments.length === 0 ? (
            <p className="text-sm text-muted">
              {order.total === 0 ? t("orders.freeOrder") : t("orders.noPayment")}
            </p>
          ) : (
            <dl>
              {order.payments.map((p) => (
                <Row key={p.id} label={`${p.provider}${p.isTest ? ` (${t("orders.test")})` : ""}`}>
                  {formatSar(p.amount, "ar")} · {p.status}
                </Row>
              ))}
              {order.paymobTransactionId ? (
                <Row label={t("orders.transaction")}>
                  <Mono>{order.paymobTransactionId}</Mono>
                </Row>
              ) : null}
            </dl>
          )}
        </Card>
      </div>

      <Card title={t("orders.items")}>
        <ul className="divide-y divide-line text-sm">
          {order.items.map((i) => (
            <li key={i.id} className="py-3">
              <div className="flex justify-between gap-4">
                <span>
                  {i.productId ? (
                    <Link href={`/admin/products/${i.productId}`} className="hover:underline">
                      {i.titleSnapshotAr}
                    </Link>
                  ) : (
                    i.titleSnapshotAr
                  )}
                </span>
                <span>{formatSar(i.priceSnapshot, "ar")}</span>
              </div>
              {order.grants
                .filter((g) => g.orderItemId === i.id)
                .map((g) => {
                  const expired = g.expiresAt !== null && g.expiresAt <= now;
                  const label = `${g.filename} v${g.version}`;
                  return (
                    <div
                      key={g.id}
                      className="mt-2 flex flex-wrap items-end justify-between gap-3 rounded-md bg-surface-2/60 px-3 py-2"
                    >
                      <div className="space-y-0.5">
                        <Mono className="text-xs">{label}</Mono>
                        <p className="text-xs text-muted">
                          {t("orders.downloads", {
                            used: formatNumber(g.downloadsUsed),
                            max: formatNumber(g.maxDownloads),
                          })}
                          {" · "}
                          {g.expiresAt
                            ? t("orders.until", { date: formatDateTime(g.expiresAt) })
                            : t("orders.noExpiry")}
                          {expired ? (
                            <>
                              {" "}
                              · <span className="text-pulse-red">{t("orders.expired")}</span>
                            </>
                          ) : null}
                        </p>
                      </div>
                      {order.status === "paid" ? (
                        <GrantEditor
                          id={g.id}
                          label={label}
                          maxDownloads={g.maxDownloads}
                          expiresOn={g.expiresAt ? addDays(riyadhDay(g.expiresAt), -1) : ""}
                        />
                      ) : null}
                    </div>
                  );
                })}
            </li>
          ))}
        </ul>
      </Card>

      {order.bookings.length > 0 ? (
        <Card title={t("nav.bookings")}>
          <ul className="space-y-2 text-sm">
            {order.bookings.map((b) => (
              <li key={b.id} className="flex flex-wrap items-center gap-3">
                <Link href={`/admin/bookings/${b.id}`} className="font-medium hover:underline">
                  {formatSlot(b.startsAt, "ar")}
                </Link>
                <BookingStatusBadge status={b.status} />
                {b.topic ? <span className="text-muted">{b.topic}</span> : null}
              </li>
            ))}
          </ul>
        </Card>
      ) : null}

      <div className="grid gap-4 lg:grid-cols-2">
        <Card title={t("orders.events")}>
          {order.events.length === 0 ? (
            <EmptyState title={t("orders.noEvents")} />
          ) : (
            <ul className="space-y-2 text-xs">
              {order.events.map((e) => (
                <li key={e.id} className="rounded-md bg-surface-2/60 p-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <Mono>{e.eventType}</Mono>
                    <Badge tone={e.hmacValid ? "green" : "red"}>
                      {e.hmacValid ? t("orders.hmacOk") : t("orders.hmacBad")}
                    </Badge>
                    <span className="text-muted">{formatDateTime(e.receivedAt)}</span>
                  </div>
                  <Mono className="mt-1 block break-all text-muted">
                    {JSON.stringify(e.summary)}
                  </Mono>
                  {e.error ? <p className="mt-1 text-pulse-red">{e.error}</p> : null}
                </li>
              ))}
            </ul>
          )}
        </Card>
        <Card title={t("orders.history")}>
          {order.history.length === 0 ? (
            <EmptyState title={t("orders.noHistory")} />
          ) : (
            <ul className="space-y-2 text-sm">
              {order.history.map((h) => (
                <li key={h.id}>
                  <span className="font-medium">{auditLabel(t, h.action)}</span>
                  <span className="text-muted">
                    {" "}
                    — {h.actor ?? t("orders.system")} · {formatDateTime(h.createdAt)}
                  </span>
                  {h.reason ? <p className="text-muted">«{h.reason}»</p> : null}
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>
    </div>
  );
}

export default function OrderPage(props: PageProps<"/admin/orders/[id]">) {
  return (
    <Suspense fallback={<Skeleton className="h-[70vh]" />}>
      <Detail {...props} />
    </Suspense>
  );
}
