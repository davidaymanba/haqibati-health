import { Download } from "lucide-react";
import { getTranslations } from "next-intl/server";
import Link from "next/link";
import { connection } from "next/server";
import { Suspense } from "react";

import { OrderStatusBadge } from "@/components/admin/status-badge";
import { FilterBar, FilterSelect, Pagination } from "@/components/admin/tables/list-controls";
import {
  Badge,
  EmptyState,
  Mono,
  PageHeader,
  Skeleton,
  Table,
  Td,
  Th,
} from "@/components/admin/ui/primitives";
import { ORDER_STATUSES } from "@/db/schema/commerce";
import { formatDateTime, formatNumber } from "@/lib/admin/format";
import { firstValues } from "@/lib/admin/pagination";
import { listOrders } from "@/lib/admin/queries/orders";
import { requireStaff } from "@/lib/auth/guards";
import { formatSar } from "@/lib/money";

function DateInput({ name, label, value }: { name: string; label: string; value?: string }) {
  return (
    <label className="text-xs text-muted">
      {label}
      <input
        type="date"
        name={name}
        defaultValue={value}
        className="block rounded-md border border-line bg-surface px-2 py-1.5 text-sm text-foreground"
      />
    </label>
  );
}

async function OrderList({ searchParams }: PageProps<"/admin/orders">) {
  await requireStaff({ permission: "orders:manage" });
  await connection();
  const raw = await searchParams;
  const t = await getTranslations({ locale: "ar", namespace: "Admin" });
  const { rows, total, params } = await listOrders(raw);
  const query = new URLSearchParams(
    Object.entries(firstValues(raw)).filter(
      (e): e is [string, string] => Boolean(e[1]) && e[0] !== "page",
    ),
  );
  query.set("kind", "orders");

  return (
    <>
      <FilterBar q={params.q} resetHref="/admin/orders">
        <FilterSelect
          name="status"
          label={t("orders.allStatuses")}
          value={params.status}
          options={ORDER_STATUSES.map((s) => ({ value: s, label: t(`orderStatus.${s}`) }))}
        />
        <FilterSelect
          name="flagged"
          label={t("orders.anyFlag")}
          value={params.flagged}
          options={[{ value: "1", label: t("orders.flaggedOnly") }]}
        />
        <DateInput name="from" label={t("orders.from")} value={params.from} />
        <DateInput name="to" label={t("orders.to")} value={params.to} />
        {params.product ? <input type="hidden" name="product" value={params.product} /> : null}
      </FilterBar>
      <div className="mb-3 flex justify-end">
        <a
          href={`/api/admin/export?${query}`}
          className="inline-flex items-center gap-1.5 text-sm text-vital-green hover:underline"
        >
          <Download aria-hidden className="size-4" />
          {t("orders.exportCsv")}
        </a>
      </div>
      {rows.length === 0 ? (
        <EmptyState title={t("list.empty")} />
      ) : (
        <Table label={t("nav.orders")}>
          <thead>
            <tr>
              <Th>{t("orders.number")}</Th>
              <Th>{t("orders.customer")}</Th>
              <Th>{t("orders.items")}</Th>
              <Th>{t("orders.total")}</Th>
              <Th>{t("orders.status")}</Th>
              <Th>{t("orders.date")}</Th>
            </tr>
          </thead>
          <tbody>
            {rows.map((o) => (
              <tr key={o.id} className="hover:bg-surface-2/50">
                <Td>
                  <Link href={`/admin/orders/${o.id}`} className="font-medium hover:underline">
                    <Mono>{o.number}</Mono>
                  </Link>
                  {o.flag ? (
                    <span className="ms-2">
                      <Badge tone="red">
                        {t(`orders.flags.${o.flag === "slot_taken" ? "slot_taken" : "other"}`)}
                      </Badge>
                    </span>
                  ) : null}
                </Td>
                <Td>
                  <div>{o.name}</div>
                  <Mono className="text-xs text-muted">{o.email}</Mono>
                </Td>
                <Td>{formatNumber(o.items)}</Td>
                <Td>{formatSar(o.total, "ar")}</Td>
                <Td>
                  <OrderStatusBadge status={o.status} />
                </Td>
                <Td className="text-muted">{formatDateTime(o.createdAt)}</Td>
              </tr>
            ))}
          </tbody>
        </Table>
      )}
      <Pagination
        page={params.page}
        total={total}
        basePath="/admin/orders"
        params={firstValues(raw)}
      />
    </>
  );
}

export default async function OrdersPage(props: PageProps<"/admin/orders">) {
  const t = await getTranslations({ locale: "ar", namespace: "Admin" });
  return (
    <>
      <PageHeader title={t("nav.orders")} />
      <Suspense fallback={<Skeleton className="h-96" />}>
        <OrderList {...props} />
      </Suspense>
    </>
  );
}
