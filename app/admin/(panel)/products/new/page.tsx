import { getTranslations } from "next-intl/server";
import { connection } from "next/server";
import { Suspense } from "react";

import { NewProductForm } from "@/components/admin/products/new-product-form";
import { PageHeader, Skeleton } from "@/components/admin/ui/primitives";
import { categoryOptions } from "@/lib/admin/products";
import { requireStaff } from "@/lib/auth/guards";

async function Form() {
  await requireStaff({ permission: "products:manage" });
  await connection();
  return <NewProductForm categories={await categoryOptions()} />;
}

export default async function NewProductPage() {
  const t = await getTranslations({ locale: "ar", namespace: "Admin.products" });
  return (
    <>
      <PageHeader title={t("new")} description={t("newHint")} />
      <Suspense fallback={<Skeleton className="h-72 max-w-xl" />}>
        <Form />
      </Suspense>
    </>
  );
}
