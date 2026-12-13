import { Plus } from "lucide-react";
import { getTranslations } from "next-intl/server";
import Link from "next/link";
import { connection } from "next/server";
import { Suspense } from "react";

import { FeaturedToggle } from "@/components/admin/products/row-toggles";
import { ProductStatusBadge } from "@/components/admin/status-badge";
import { FilterBar, FilterSelect, Pagination } from "@/components/admin/tables/list-controls";
import {
  Badge,
  EmptyState,
  LinkButton,
  Mono,
  PageHeader,
  Skeleton,
  Table,
  Td,
  Th,
} from "@/components/admin/ui/primitives";
import { PRODUCT_STATUSES, PRODUCT_TYPES } from "@/db/schema/enums";
import { firstValues } from "@/lib/admin/pagination";
import { categoryOptions } from "@/lib/admin/products";
import { listProducts } from "@/lib/admin/queries/products";
import { requireStaff } from "@/lib/auth/guards";
import { formatSar } from "@/lib/money";

async function ProductList({ searchParams }: PageProps<"/admin/products">) {
  await requireStaff({ permission: "products:manage" });
  await connection();
  const raw = await searchParams;
  const t = await getTranslations({ locale: "ar", namespace: "Admin" });
  const [{ rows, total, params }, cats] = await Promise.all([listProducts(raw), categoryOptions()]);

  return (
    <>
      <FilterBar q={params.q} resetHref="/admin/products">
        <FilterSelect
          name="type"
          label={t("products.allTypes")}
          value={params.type}
          options={PRODUCT_TYPES.map((v) => ({ value: v, label: t(`productType.${v}`) }))}
        />
        <FilterSelect
          name="status"
          label={t("products.allStatuses")}
          value={params.status}
          options={PRODUCT_STATUSES.map((v) => ({ value: v, label: t(`productStatus.${v}`) }))}
        />
        <FilterSelect
          name="category"
          label={t("products.allCategories")}
          value={params.category}
          options={cats.map((c) => ({ value: c.id, label: c.nameAr }))}
        />
        <FilterSelect
          name="missing"
          label={t("products.anyTranslation")}
          value={params.missing}
          options={[{ value: "1", label: t("products.missingTranslation") }]}
        />
      </FilterBar>

      {rows.length === 0 ? (
        <EmptyState title={t("list.empty")} />
      ) : (
        <Table label={t("nav.products")}>
          <thead>
            <tr>
              <Th className="w-10">
                <span className="sr-only">{t("products.featured")}</span>
              </Th>
              <Th>{t("products.title")}</Th>
              <Th>{t("products.type")}</Th>
              <Th>{t("products.category")}</Th>
              <Th>{t("products.price")}</Th>
              <Th>{t("products.status")}</Th>
            </tr>
          </thead>
          <tbody>
            {rows.map((p) => (
              <tr key={p.id} className="hover:bg-surface-2/50">
                <Td>
                  <FeaturedToggle id={p.id} isFeatured={p.isFeatured} />
                </Td>
                <Td>
                  <Link href={`/admin/products/${p.id}`} className="font-medium hover:underline">
                    {p.titleAr}
                  </Link>
                  <div className="mt-0.5 flex flex-wrap items-center gap-1.5 text-xs text-muted">
                    <Mono>{p.slug}</Mono>
                    {p.missingTranslation ? (
                      <Badge tone="amber">{t("products.missingTranslation")}</Badge>
                    ) : null}
                    {(p.type === "kit" || p.type === "file") &&
                    p.regularPrice > 0 &&
                    p.files === 0 ? (
                      <Badge tone="red">{t("products.noFiles")}</Badge>
                    ) : null}
                  </div>
                </Td>
                <Td>{t(`productType.${p.type}`)}</Td>
                <Td className="text-muted">{p.category}</Td>
                <Td>
                  {p.salePrice !== null ? (
                    <>
                      {formatSar(p.salePrice, "ar")}{" "}
                      <s className="text-xs text-muted">{formatSar(p.regularPrice, "ar")}</s>
                    </>
                  ) : (
                    formatSar(p.regularPrice, "ar")
                  )}
                </Td>
                <Td>
                  <ProductStatusBadge status={p.status} />
                </Td>
              </tr>
            ))}
          </tbody>
        </Table>
      )}
      <Pagination
        page={params.page}
        total={total}
        basePath="/admin/products"
        params={firstValues(raw)}
      />
    </>
  );
}

export default async function ProductsPage(props: PageProps<"/admin/products">) {
  const t = await getTranslations({ locale: "ar", namespace: "Admin" });
  return (
    <>
      <PageHeader
        title={t("nav.products")}
        actions={
          <LinkButton href="/admin/products/new" variant="primary">
            <Plus aria-hidden className="size-4" />
            {t("products.new")}
          </LinkButton>
        }
      />
      <Suspense fallback={<Skeleton className="h-96" />}>
        <ProductList {...props} />
      </Suspense>
    </>
  );
}
