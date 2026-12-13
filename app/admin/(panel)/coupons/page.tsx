import { getTranslations } from "next-intl/server";
import { connection } from "next/server";
import { Suspense } from "react";

import {
  CouponRowActions,
  NewCouponButton,
  type ProductOption,
} from "@/components/admin/marketing/coupon-editor";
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
import { formatDate, formatNumber } from "@/lib/admin/format";
import { firstValues } from "@/lib/admin/pagination";
import { couponProductOptions, listCoupons } from "@/lib/admin/queries/marketing";
import { requireStaff } from "@/lib/auth/guards";
import { riyadhDay } from "@/lib/booking/time";
import { formatSar, halalasToDecimal } from "@/lib/money";

async function Coupons({ searchParams }: PageProps<"/admin/coupons">) {
  await requireStaff({ permission: "coupons:manage" });
  await connection();
  const raw = await searchParams;
  const t = await getTranslations({ locale: "ar", namespace: "Admin" });
  const [{ rows, total, params }, productRows] = await Promise.all([
    listCoupons(raw),
    couponProductOptions(),
  ]);
  const products: ProductOption[] = productRows.map((p) => ({
    id: p.id,
    title: p.titleAr,
    archived: p.status === "archived",
  }));

  return (
    <>
      <div className="mb-4 flex justify-end">
        <NewCouponButton products={products} initialOpen={firstValues(raw).new === "1"} />
      </div>
      <FilterBar q={params.q} resetHref="/admin/coupons">
        <FilterSelect
          name="state"
          label={t("coupons.allStates")}
          value={params.state}
          options={[
            { value: "active", label: t("coupons.stateActive") },
            { value: "inactive", label: t("coupons.stateInactive") },
          ]}
        />
      </FilterBar>
      {rows.length === 0 ? (
        <EmptyState title={t("coupons.empty")} />
      ) : (
        <Table label={t("nav.coupons")}>
          <thead>
            <tr>
              <Th>{t("coupons.code")}</Th>
              <Th>{t("coupons.discount")}</Th>
              <Th>{t("coupons.validity")}</Th>
              <Th>{t("coupons.uses")}</Th>
              <Th>{t("coupons.discountGiven")}</Th>
              <Th>{t("coupons.revenue")}</Th>
              <Th>
                <span className="sr-only">{t("coupons.actions")}</span>
              </Th>
            </tr>
          </thead>
          <tbody>
            {rows.map((c) => {
              const used = c.maxUses !== null && c.usedCount >= c.maxUses;
              return (
                <tr key={c.id}>
                  <Td>
                    <Mono className="font-bold">{c.code}</Mono>
                    {!c.isActive ? (
                      <Badge tone="neutral">{t("coupons.stateInactive")}</Badge>
                    ) : c.expired ? (
                      <Badge tone="amber">{t("coupons.expired")}</Badge>
                    ) : used ? (
                      <Badge tone="amber">{t("coupons.usedUp")}</Badge>
                    ) : null}
                  </Td>
                  <Td>
                    {c.type === "percent"
                      ? t("coupons.percentOff", { n: formatNumber(c.value) })
                      : formatSar(c.value, "ar")}
                    {c.productScope ? (
                      <span className="block text-xs text-muted">
                        {t("coupons.scopedTo", { n: formatNumber(c.productScope.length) })}
                      </span>
                    ) : null}
                    {c.minTotal ? (
                      <span className="block text-xs text-muted">
                        {t("coupons.minTotalShort", { amount: formatSar(c.minTotal, "ar") })}
                      </span>
                    ) : null}
                  </Td>
                  <Td className="text-muted">
                    {c.startsAt || c.endsAt
                      ? `${formatDate(c.startsAt)} – ${formatDate(c.endsAt)}`
                      : t("coupons.always")}
                  </Td>
                  <Td>
                    {formatNumber(c.usedCount)}
                    {c.maxUses !== null ? ` / ${formatNumber(c.maxUses)}` : ""}
                  </Td>
                  <Td>{formatSar(c.discountGiven, "ar")}</Td>
                  <Td>{formatSar(c.revenue, "ar")}</Td>
                  <Td>
                    <CouponRowActions
                      products={products}
                      usedCount={c.usedCount}
                      coupon={{
                        id: c.id,
                        code: c.code,
                        type: c.type,
                        value: c.type === "percent" ? String(c.value) : halalasToDecimal(c.value),
                        minTotal: c.minTotal ? halalasToDecimal(c.minTotal) : "",
                        maxUses: c.maxUses !== null ? String(c.maxUses) : "",
                        startsOn: c.startsAt ? riyadhDay(c.startsAt) : "",
                        endsOn: c.endsAt ? riyadhDay(c.endsAt) : "",
                        productScope: c.productScope ?? [],
                        isActive: c.isActive,
                      }}
                    />
                  </Td>
                </tr>
              );
            })}
          </tbody>
        </Table>
      )}
      <Pagination
        page={params.page}
        total={total}
        basePath="/admin/coupons"
        params={firstValues(raw)}
      />
    </>
  );
}

export default async function CouponsPage(props: PageProps<"/admin/coupons">) {
  const t = await getTranslations({ locale: "ar", namespace: "Admin" });
  return (
    <>
      <PageHeader title={t("nav.coupons")} description={t("coupons.subtitle")} />
      <Suspense fallback={<Skeleton className="h-96" />}>
        <Coupons {...props} />
      </Suspense>
    </>
  );
}
