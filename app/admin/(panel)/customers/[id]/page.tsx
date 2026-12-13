import { getTranslations } from "next-intl/server";
import Link from "next/link";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { Suspense } from "react";
import { z } from "zod";

import { MagicLinkButton } from "@/components/admin/orders/magic-link-button";
import { OrderStatusBadge } from "@/components/admin/status-badge";
import {
  Badge,
  Card,
  EmptyState,
  Mono,
  PageHeader,
  Skeleton,
} from "@/components/admin/ui/primitives";
import { formatDate, formatDateTime, formatNumber } from "@/lib/admin/format";
import { getCustomer } from "@/lib/admin/queries/orders";
import { requireStaff } from "@/lib/auth/guards";
import { formatSar } from "@/lib/money";

async function Detail({ params }: PageProps<"/admin/customers/[id]">) {
  await requireStaff({ permission: "customers:manage" });
  await connection();
  const { id } = await params;
  if (!z.string().min(1).max(64).safeParse(id).success) notFound();
  const customer = await getCustomer(id);
  if (!customer) notFound();
  const t = await getTranslations({ locale: "ar", namespace: "Admin" });
  const paid = customer.history.filter((o) => o.status === "paid").length;
  return (
    <>
      <PageHeader
        title={customer.name || customer.email}
        description={<Mono>{customer.email}</Mono>}
        actions={<MagicLinkButton id={customer.id} />}
      />
      <div className="mb-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Card>
          <p className="text-xs text-muted">{t("customers.lifetime")}</p>
          <p className="mt-1 text-xl font-bold">{formatSar(customer.lifetime, "ar")}</p>
        </Card>
        <Card>
          <p className="text-xs text-muted">{t("customers.orders")}</p>
          <p className="mt-1 text-xl font-bold">{formatNumber(paid)}</p>
        </Card>
        <Card>
          <p className="text-xs text-muted">{t("customers.since")}</p>
          <p className="mt-1 text-xl font-bold">{formatDate(customer.createdAt)}</p>
        </Card>
        <Card>
          <p className="text-xs text-muted">{t("customers.verified")}</p>
          <p className="mt-1">
            <Badge tone={customer.emailVerified ? "green" : "amber"}>
              {customer.emailVerified ? t("customers.yes") : t("customers.no")}
            </Badge>
          </p>
        </Card>
      </div>
      <Card title={t("customers.history")}>
        {customer.history.length === 0 ? (
          <EmptyState title={t("orders.none")} />
        ) : (
          <ul className="divide-y divide-line text-sm">
            {customer.history.map((o) => (
              <li key={o.id} className="flex flex-wrap items-center gap-3 py-2">
                <Link href={`/admin/orders/${o.id}`} className="hover:underline">
                  <Mono>{o.number}</Mono>
                </Link>
                <span className="text-muted">{formatDateTime(o.createdAt)}</span>
                <span className="ms-auto">{formatSar(o.total, "ar")}</span>
                <OrderStatusBadge status={o.status} />
              </li>
            ))}
          </ul>
        )}
      </Card>
    </>
  );
}

export default function CustomerPage(props: PageProps<"/admin/customers/[id]">) {
  return (
    <Suspense fallback={<Skeleton className="h-96" />}>
      <Detail {...props} />
    </Suspense>
  );
}
