"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useTranslations } from "next-intl";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import type { z } from "zod";

import { PRODUCT_TYPES } from "@/db/schema/enums";
import { createProductAction } from "@/lib/actions/admin/products";
import { newProductSchema } from "@/lib/validation/admin/product";

import { SelectField, TextField } from "../ui/fields";
import { Button } from "../ui/primitives";
import { useAdminAction } from "../ui/use-admin-action";
import { useValidationMessage } from "../ui/validation";

type Input = z.input<typeof newProductSchema>;

/** Step one of a new product: the minimum to create a draft, then the full editor opens. */
export function NewProductForm({ categories }: { categories: { id: string; nameAr: string }[] }) {
  const t = useTranslations("Admin");
  const msg = useValidationMessage();
  const router = useRouter();
  const create = useAdminAction(createProductAction);
  const { register, handleSubmit, getValues, setError, formState } = useForm<Input>({
    resolver: zodResolver(newProductSchema) as never,
    defaultValues: { titleAr: "", slug: "", type: "kit", categoryId: categories[0]?.id ?? "" },
  });
  const e = formState.errors;

  return (
    <form
      noValidate
      onSubmit={handleSubmit(async () => {
        const result = await create.run(getValues(), {
          onSuccess: ({ id }) => router.push(`/admin/products/${id}`),
        });
        if (!result.ok && result.fieldErrors?.slug) setError("slug", { message: "taken" });
      })}
      className="max-w-xl space-y-4 rounded-lg border border-line bg-surface p-5"
    >
      <TextField
        label={t("products.titleAr")}
        dir="rtl"
        error={msg(e.titleAr?.message)}
        {...register("titleAr")}
      />
      <TextField
        label={t("products.slug")}
        dir="ltr"
        placeholder="bls-instructor-kit"
        error={msg(e.slug?.message)}
        hint={t("products.slugNewHint")}
        {...register("slug")}
      />
      <div className="grid gap-4 sm:grid-cols-2">
        <SelectField
          label={t("products.type")}
          options={PRODUCT_TYPES.map((v) => ({ value: v, label: t(`productType.${v}`) }))}
          {...register("type")}
        />
        <SelectField
          label={t("products.category")}
          options={categories.map((c) => ({ value: c.id, label: c.nameAr }))}
          error={msg(e.categoryId?.message)}
          {...register("categoryId")}
        />
      </div>
      <Button type="submit" variant="primary" pending={create.pending}>
        {t("products.createDraft")}
      </Button>
    </form>
  );
}
