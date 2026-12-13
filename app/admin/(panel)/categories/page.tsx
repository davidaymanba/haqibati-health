import { asc, count, eq } from "drizzle-orm";
import { getTranslations } from "next-intl/server";
import { connection } from "next/server";
import { Suspense } from "react";

import { CategoriesManager } from "@/components/admin/products/categories-manager";
import { PageHeader, Skeleton } from "@/components/admin/ui/primitives";
import { db } from "@/db";
import { categories, products } from "@/db/schema";
import { requireStaff } from "@/lib/auth/guards";

async function Manager() {
  await requireStaff({ permission: "categories:manage" });
  await connection();
  const rows = await db
    .select({
      id: categories.id,
      slug: categories.slug,
      nameAr: categories.nameAr,
      nameEn: categories.nameEn,
      family: categories.family,
      products: count(products.id),
    })
    .from(categories)
    .leftJoin(products, eq(products.categoryId, categories.id))
    .groupBy(categories.id)
    .orderBy(asc(categories.sort), asc(categories.nameAr));
  // Remount when the server list changes (after create/edit/delete).
  return (
    <CategoriesManager
      key={rows.map((r) => `${r.id}:${r.nameAr}:${r.products}`).join("|")}
      initial={rows}
    />
  );
}

export default async function CategoriesPage() {
  const t = await getTranslations({ locale: "ar", namespace: "Admin" });
  return (
    <>
      <PageHeader title={t("nav.categories")} description={t("categories.hint")} />
      <Suspense fallback={<Skeleton className="h-96" />}>
        <Manager />
      </Suspense>
    </>
  );
}
