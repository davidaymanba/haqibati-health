"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { Pencil, Plus, Trash2 } from "lucide-react";
import { useTranslations } from "next-intl";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { useForm } from "react-hook-form";
import type { z } from "zod";

import { CATEGORY_FAMILIES } from "@/db/schema/enums";
import {
  deleteCategoryAction,
  reorderCategoriesAction,
  saveCategoryAction,
} from "@/lib/actions/admin/products";
import { formatNumber } from "@/lib/admin/format";
import { categorySchema } from "@/lib/validation/admin/product";

import { type Keyed, SortableList } from "../editors/sortable-list";
import { Dialog } from "../ui/dialog";
import { Bilingual, SelectField, TextField } from "../ui/fields";
import { Badge, Button, Mono } from "../ui/primitives";
import { useAdminAction } from "../ui/use-admin-action";
import { useValidationMessage } from "../ui/validation";
import { useUnsavedChanges } from "../ui/unsaved";

export type CategoryRow = {
  id: string;
  slug: string;
  nameAr: string;
  nameEn: string | null;
  family: (typeof CATEGORY_FAMILIES)[number];
  products: number;
};

type Input = z.input<typeof categorySchema>;

export function CategoriesManager({ initial }: { initial: CategoryRow[] }) {
  const t = useTranslations("Admin");
  const router = useRouter();
  const [items, setItems] = useState<Keyed<CategoryRow>[]>(() =>
    initial.map((c) => ({ ...c, key: c.id })),
  );
  const [editing, setEditing] = useState<CategoryRow | "new" | null>(null);
  const reorder = useAdminAction(reorderCategoriesAction);
  const remove = useAdminAction(deleteCategoryAction);
  const [dirtyOrder, setDirtyOrder] = useState(false);
  useUnsavedChanges(dirtyOrder);

  return (
    <div className="space-y-4">
      <div className="flex gap-2">
        <Button variant="primary" onClick={() => setEditing("new")}>
          <Plus aria-hidden className="size-4" />
          {t("categories.new")}
        </Button>
        {dirtyOrder ? (
          <Button
            pending={reorder.pending}
            onClick={() =>
              reorder.run(
                { ids: items.map((i) => i.id) },
                { success: t("saved"), onSuccess: () => setDirtyOrder(false) },
              )
            }
          >
            {t("categories.saveOrder")}
          </Button>
        ) : null}
      </div>
      <SortableList
        items={items}
        removable={false}
        onChange={(next) => {
          setItems(next);
          setDirtyOrder(true);
        }}
        itemLabel={(c) => c.nameAr}
        renderItem={(c) => (
          <div className="flex flex-wrap items-center gap-3">
            <span className="font-medium">{c.nameAr}</span>
            {c.nameEn ? (
              <span dir="ltr" className="text-sm text-muted">
                {c.nameEn}
              </span>
            ) : (
              <Badge tone="amber">{t("products.missingTranslation")}</Badge>
            )}
            <Mono className="text-xs text-muted">{c.slug}</Mono>
            <Badge>{t(`family.${c.family}`)}</Badge>
            <span className="text-sm text-muted">
              {t("categories.products", { n: formatNumber(c.products) })}
            </span>
            <div className="ms-auto flex gap-1">
              <button
                type="button"
                onClick={() => setEditing(c)}
                aria-label={`${t("edit")} ${c.nameAr}`}
                className="rounded p-1.5 text-muted hover:text-foreground"
              >
                <Pencil aria-hidden className="size-4" />
              </button>
              <button
                type="button"
                disabled={c.products > 0 || remove.pending}
                title={c.products > 0 ? t("categories.inUse") : t("delete")}
                aria-label={`${t("delete")} ${c.nameAr}`}
                onClick={() => {
                  if (!window.confirm(t("categories.confirmDelete", { name: c.nameAr }))) return;
                  void remove.run(
                    { id: c.id },
                    {
                      success: t("deleted"),
                      onSuccess: () => {
                        setItems((list) => list.filter((i) => i.id !== c.id));
                        router.refresh();
                      },
                    },
                  );
                }}
                className="rounded p-1.5 text-muted hover:text-pulse-red disabled:opacity-30"
              >
                <Trash2 aria-hidden className="size-4" />
              </button>
            </div>
          </div>
        )}
      />
      <Dialog
        open={editing !== null}
        onClose={() => setEditing(null)}
        title={editing === "new" ? t("categories.new") : t("categories.edit")}
      >
        {editing !== null ? (
          <CategoryForm
            category={editing === "new" ? null : editing}
            onDone={() => {
              setEditing(null);
              router.refresh();
            }}
          />
        ) : null}
      </Dialog>
    </div>
  );
}

function CategoryForm({ category, onDone }: { category: CategoryRow | null; onDone: () => void }) {
  const t = useTranslations("Admin");
  const msg = useValidationMessage();
  const save = useAdminAction(saveCategoryAction);
  const { register, handleSubmit, getValues, setError, formState } = useForm<Input>({
    resolver: zodResolver(categorySchema) as never,
    defaultValues: {
      id: category?.id,
      slug: category?.slug ?? "",
      nameAr: category?.nameAr ?? "",
      nameEn: category?.nameEn ?? "",
      family: category?.family ?? "aha",
    },
  });
  useUnsavedChanges(formState.isDirty);
  const e = formState.errors;
  return (
    <form
      noValidate
      className="space-y-4"
      onSubmit={handleSubmit(async () => {
        const result = await save.run(getValues(), { success: t("saved"), onSuccess: onDone });
        if (!result.ok && result.fieldErrors?.slug) setError("slug", { message: "taken" });
      })}
    >
      <Bilingual
        ar={
          <TextField
            label={t("categories.nameAr")}
            dir="rtl"
            error={msg(e.nameAr?.message)}
            {...register("nameAr")}
          />
        }
        en={
          <TextField
            label={t("categories.nameEn")}
            dir="ltr"
            error={msg(e.nameEn?.message)}
            {...register("nameEn")}
          />
        }
      />
      <TextField
        label={t("products.slug")}
        dir="ltr"
        error={msg(e.slug?.message)}
        hint={t("categories.slugHint")}
        {...register("slug")}
      />
      <SelectField
        label={t("categories.family")}
        options={CATEGORY_FAMILIES.map((f) => ({ value: f, label: t(`family.${f}`) }))}
        {...register("family")}
      />
      <Button type="submit" variant="primary" pending={save.pending}>
        {t("save")}
      </Button>
    </form>
  );
}
