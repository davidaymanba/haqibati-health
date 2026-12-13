import { getTranslations } from "next-intl/server";
import Link from "next/link";
import { connection } from "next/server";
import { Suspense } from "react";

import { FilterBar, Pagination } from "@/components/admin/tables/list-controls";
import {
  EmptyState,
  Mono,
  PageHeader,
  Skeleton,
  Table,
  Td,
  Th,
} from "@/components/admin/ui/primitives";
import { formatDate, formatNumber } from "@/lib/admin/format";
import { firstValues } from "@/lib/admin/pagination";
import { listCustomers } from "@/lib/admin/queries/orders";
import { requireStaff } from "@/lib/auth/guards";
import { formatSar } from "@/lib/money";

async function CustomerList({ searchParams }: PageProps<"/admin/customers">) {
  await requireStaff({ permission: "customers:manage" });
  await connection();
  const raw = await searchParams;
  const t = await getTranslations({ locale: "ar", namespace: "Admin" });
  const { rows, total, params } = await listCustomers(raw);
  return (
    <>
      <FilterBar q={params.q} resetHref="/admin/customers" />
      {rows.length === 0 ? (
        <EmptyState title={t("list.empty")} />
      ) : (
        <Table label={t("nav.customers")}>
          <thead>
            <tr>
              <Th>{t("orders.name")}</Th>
              <Th>{t("orders.email")}</Th>
              <Th>{t("customers.orders")}</Th>
              <Th>{t("customers.lifetime")}</Th>
              <Th>{t("customers.since")}</Th>
            </tr>
          </thead>
          <tbody>
            {rows.map((c) => (
              <tr key={c.id} className="hover:bg-surface-2/50">
                <Td>
                  <Link href={`/admin/customers/${c.id}`} className="font-medium hover:underline">
                    {c.name || "—"}
                  </Link>
                </Td>
                <Td>
                  <Mono className="text-muted">{c.email}</Mono>
                </Td>
                <Td>{formatNumber(c.orders)}</Td>
                <Td>{formatSar(c.lifetime, "ar")}</Td>
                <Td className="text-muted">{formatDate(c.createdAt)}</Td>
              </tr>
            ))}
          </tbody>
        </Table>
      )}
      <Pagination
        page={params.page}
        total={total}
        basePath="/admin/customers"
        params={firstValues(raw)}
      />
    </>
  );
}

export default async function CustomersPage(props: PageProps<"/admin/customers">) {
  const t = await getTranslations({ locale: "ar", namespace: "Admin" });
  return (
    <>
      <PageHeader title={t("nav.customers")} />
      <Suspense fallback={<Skeleton className="h-96" />}>
        <CustomerList {...props} />
      </Suspense>
    </>
  );
}
