"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { Copy, ExternalLink, Trash2 } from "lucide-react";
import { useTranslations } from "next-intl";
import { useRouter } from "next/navigation";
import { type ReactNode, useEffect, useRef } from "react";
import { Controller, type FieldErrors, useForm } from "react-hook-form";

import type { TiptapDoc } from "@/db/schema/catalog";
import { PRODUCT_LEVELS, PRODUCT_STATUSES, PRODUCT_TYPES } from "@/db/schema/enums";
import {
  deleteProductAction,
  duplicateProductAction,
  updateProductAction,
} from "@/lib/actions/admin/products";
import { BRAND } from "@/lib/brand";
import { halalasToDecimal } from "@/lib/money";
import { publicEnv } from "@/lib/public-env";
import { type ProductInput, productSchema } from "@/lib/validation/admin/product";

import { ImageField } from "../editors/image-field";
import { RichTextEditor } from "../editors/rich-text-editor";
import {
  Bilingual,
  CheckboxField,
  FormSection,
  SelectField,
  TextArea,
  TextField,
} from "../ui/fields";
import { Badge, Button } from "../ui/primitives";
import { Tabs } from "../ui/tabs";
import { useAdminAction } from "../ui/use-admin-action";
import { useValidationMessage } from "../ui/validation";
import { FilesPanel, type FileRow } from "./files-panel";
import { ContentsEditor, FaqsEditor, VideosEditor, type ListData } from "./list-editors";

export type EditorProduct = {
  id: string;
  slug: string;
  type: (typeof PRODUCT_TYPES)[number];
  level: (typeof PRODUCT_LEVELS)[number] | null;
  categoryId: string;
  titleAr: string;
  titleEn: string | null;
  shortDescAr: string | null;
  shortDescEn: string | null;
  descriptionAr: TiptapDoc | null;
  descriptionEn: TiptapDoc | null;
  audienceAr: string | null;
  audienceEn: string | null;
  regularPrice: number;
  salePrice: number | null;
  status: (typeof PRODUCT_STATUSES)[number];
  isFeatured: boolean;
  seoTitleAr: string | null;
  seoTitleEn: string | null;
  seoDescriptionAr: string | null;
  seoDescriptionEn: string | null;
  ogImage: string | null;
  updatedAt: string;
};

const AUTOSAVE_MS = 4000;

function toForm(p: EditorProduct): ProductInput {
  return {
    id: p.id,
    slug: p.slug,
    type: p.type,
    level: p.level ?? "",
    categoryId: p.categoryId,
    titleAr: p.titleAr,
    titleEn: p.titleEn ?? "",
    shortDescAr: p.shortDescAr ?? "",
    shortDescEn: p.shortDescEn ?? "",
    descriptionAr: p.descriptionAr,
    descriptionEn: p.descriptionEn,
    audienceAr: p.audienceAr ?? "",
    audienceEn: p.audienceEn ?? "",
    regularPrice: halalasToDecimal(p.regularPrice),
    salePrice: p.salePrice === null ? "" : halalasToDecimal(p.salePrice),
    status: p.status,
    isFeatured: p.isFeatured,
    seoTitleAr: p.seoTitleAr ?? "",
    seoTitleEn: p.seoTitleEn ?? "",
    seoDescriptionAr: p.seoDescriptionAr ?? "",
    seoDescriptionEn: p.seoDescriptionEn ?? "",
    ogImage: p.ogImage ?? "",
    loadedAt: p.updatedAt,
  };
}

export function ProductEditor({
  product,
  categories,
  lists,
  files,
}: {
  product: EditorProduct;
  categories: { id: string; nameAr: string }[];
  lists: ListData;
  files: FileRow[];
}) {
  const t = useTranslations("Admin");
  const msg = useValidationMessage();
  const router = useRouter();
  const save = useAdminAction(updateProductAction);
  const duplicate = useAdminAction(duplicateProductAction);
  const remove = useAdminAction(deleteProductAction);

  const form = useForm<ProductInput>({
    resolver: zodResolver(productSchema) as never, // validate only; the raw strings go to the action
    defaultValues: toForm(product),
    mode: "onBlur",
  });
  const {
    register,
    control,
    handleSubmit,
    getValues,
    setValue,
    reset,
    watch,
    setError,
    formState,
  } = form;
  const errors = formState.errors as FieldErrors<Record<string, unknown>>;
  const err = (name: string) => msg(errors[name]?.message as string | undefined);

  async function persist(silent: boolean) {
    const values = getValues();
    const result = await save.run(values, silent ? {} : { success: t("saved") });
    if (result.ok) {
      setValue("loadedAt", result.data.updatedAt);
      reset(getValues(), { keepValues: true });
      if (result.data.slug !== product.slug) router.refresh();
    } else if (result.fieldErrors) {
      for (const [field, messages] of Object.entries(result.fieldErrors)) {
        setError(field as keyof ProductInput, { message: messages[0] });
      }
    }
  }

  // Autosave drafts (§8): a few seconds after the last change, when the form is valid.
  const status = watch("status");
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => {
    const sub = watch((_, { type }) => {
      if (type !== "change" || getValues("status") !== "draft") return;
      if (timer.current) clearTimeout(timer.current);
      timer.current = setTimeout(async () => {
        if (await form.trigger()) await persist(true);
      }, AUTOSAVE_MS);
    });
    return () => {
      sub.unsubscribe();
      if (timer.current) clearTimeout(timer.current);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- subscribe once; persist reads live form state
  }, []);

  // Warn before leaving with unsaved changes.
  useEffect(() => {
    if (!formState.isDirty) return;
    const onBeforeUnload = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", onBeforeUnload);
    return () => window.removeEventListener("beforeunload", onBeforeUnload);
  }, [formState.isDirty]);

  const missingEn = !watch("titleEn");
  const typeOptions = PRODUCT_TYPES.map((v) => ({ value: v, label: t(`productType.${v}`) }));
  const levelOptions = [
    { value: "", label: t("products.noLevel") },
    ...PRODUCT_LEVELS.map((v) => ({ value: v, label: t(`productLevel.${v}`) })),
  ];
  const statusOptions = PRODUCT_STATUSES.map((v) => ({ value: v, label: t(`productStatus.${v}`) }));
  const categoryOptions = categories.map((c) => ({ value: c.id, label: c.nameAr }));

  const basics = (
    <div className="space-y-4">
      <FormSection title={t("products.sections.identity")}>
        <Bilingual
          ar={
            <TextField
              label={t("products.titleAr")}
              dir="rtl"
              error={err("titleAr")}
              {...register("titleAr")}
            />
          }
          en={
            <TextField
              label={t("products.titleEn")}
              dir="ltr"
              error={err("titleEn")}
              {...register("titleEn")}
            />
          }
        />
        <div className="grid gap-4 md:grid-cols-2">
          <TextField
            label={t("products.slug")}
            dir="ltr"
            error={err("slug")}
            hint={t("products.slugHint")}
            {...register("slug")}
          />
          <SelectField
            label={t("products.category")}
            options={categoryOptions}
            error={err("categoryId")}
            {...register("categoryId")}
          />
          <SelectField
            label={t("products.type")}
            options={typeOptions}
            error={err("type")}
            {...register("type")}
          />
          <SelectField label={t("products.level")} options={levelOptions} {...register("level")} />
        </div>
      </FormSection>
      <FormSection title={t("products.sections.description")}>
        <Bilingual
          ar={
            <TextArea
              label={t("products.shortDescAr")}
              dir="rtl"
              rows={2}
              error={err("shortDescAr")}
              {...register("shortDescAr")}
            />
          }
          en={
            <TextArea
              label={t("products.shortDescEn")}
              dir="ltr"
              rows={2}
              error={err("shortDescEn")}
              {...register("shortDescEn")}
            />
          }
        />
        <Bilingual
          ar={
            <Controller
              control={control}
              name="descriptionAr"
              render={({ field }) => (
                <RichTextEditor
                  label={t("products.descriptionAr")}
                  dir="rtl"
                  value={field.value as TiptapDoc | null}
                  onChange={field.onChange}
                  error={err("descriptionAr")}
                />
              )}
            />
          }
          en={
            <Controller
              control={control}
              name="descriptionEn"
              render={({ field }) => (
                <RichTextEditor
                  label={t("products.descriptionEn")}
                  dir="ltr"
                  value={field.value as TiptapDoc | null}
                  onChange={field.onChange}
                  error={err("descriptionEn")}
                />
              )}
            />
          }
        />
        <Bilingual
          ar={
            <TextArea
              label={t("products.audienceAr")}
              dir="rtl"
              error={err("audienceAr")}
              {...register("audienceAr")}
            />
          }
          en={
            <TextArea
              label={t("products.audienceEn")}
              dir="ltr"
              error={err("audienceEn")}
              {...register("audienceEn")}
            />
          }
        />
      </FormSection>
    </div>
  );

  const pricing = (
    <FormSection title={t("products.sections.pricing")}>
      <div className="grid gap-4 md:grid-cols-2">
        <TextField
          label={t("products.regularPrice")}
          inputMode="decimal"
          dir="ltr"
          error={err("regularPrice")}
          hint={t("products.priceHint")}
          {...register("regularPrice")}
        />
        <TextField
          label={t("products.salePrice")}
          inputMode="decimal"
          dir="ltr"
          error={err("salePrice")}
          hint={t("products.saleHint")}
          {...register("salePrice")}
        />
        <SelectField label={t("products.status")} options={statusOptions} {...register("status")} />
      </div>
      <CheckboxField
        label={t("products.featured")}
        hint={t("products.featuredHint")}
        {...register("isFeatured")}
      />
    </FormSection>
  );

  const seo = (
    <div className="space-y-4">
      <FormSection title={t("products.sections.seo")}>
        <Bilingual
          ar={
            <TextField
              label={t("products.seoTitleAr")}
              dir="rtl"
              error={err("seoTitleAr")}
              hint={t("products.seoTitleHint")}
              {...register("seoTitleAr")}
            />
          }
          en={
            <TextField
              label={t("products.seoTitleEn")}
              dir="ltr"
              error={err("seoTitleEn")}
              {...register("seoTitleEn")}
            />
          }
        />
        <Bilingual
          ar={
            <TextArea
              label={t("products.seoDescriptionAr")}
              dir="rtl"
              rows={3}
              error={err("seoDescriptionAr")}
              hint={t("products.seoDescriptionHint")}
              {...register("seoDescriptionAr")}
            />
          }
          en={
            <TextArea
              label={t("products.seoDescriptionEn")}
              dir="ltr"
              rows={3}
              error={err("seoDescriptionEn")}
              {...register("seoDescriptionEn")}
            />
          }
        />
        <Controller
          control={control}
          name="ogImage"
          render={({ field }) => (
            <ImageField
              label={t("products.ogImage")}
              hint={t("products.ogImageHint")}
              scope="product"
              value={(field.value as string) || null}
              onChange={(v) => field.onChange(v ?? "")}
            />
          )}
        />
      </FormSection>
      <GooglePreview
        title={watch("seoTitleAr") || watch("titleAr")}
        description={watch("seoDescriptionAr") || watch("shortDescAr") || ""}
        slug={watch("slug")}
      />
    </div>
  );

  const tabs: { key: string; label: string; badge?: ReactNode; content: ReactNode }[] = [
    {
      key: "basics",
      label: t("products.tabs.basics"),
      badge: missingEn ? <Badge tone="amber">{t("products.missingTranslation")}</Badge> : undefined,
      content: basics,
    },
    { key: "pricing", label: t("products.tabs.pricing"), content: pricing },
    {
      key: "contents",
      label: t("products.tabs.contents"),
      content: <ContentsEditor productId={product.id} initial={lists.contents} />,
    },
    {
      key: "files",
      label: t("products.tabs.files"),
      badge:
        files.length === 0 &&
        (product.type === "kit" || product.type === "file") &&
        product.regularPrice > 0 ? (
          <Badge tone="red">{t("products.noFiles")}</Badge>
        ) : undefined,
      content: <FilesPanel productId={product.id} files={files} />,
    },
    {
      key: "video",
      label: t("products.tabs.video"),
      content: <VideosEditor productId={product.id} initial={lists.videos} />,
    },
    {
      key: "faq",
      label: t("products.tabs.faq"),
      content: <FaqsEditor productId={product.id} initial={lists.faqs} />,
    },
    { key: "seo", label: t("products.tabs.seo"), content: seo },
  ];

  return (
    <form onSubmit={handleSubmit(() => persist(false))} noValidate className="space-y-4">
      <div className="sticky top-14 z-20 -mx-4 flex flex-wrap items-center gap-2 border-b border-line bg-background/95 px-4 py-3 backdrop-blur lg:-mx-6 lg:px-6">
        <h1 className="me-auto truncate text-xl font-bold">
          {watch("titleAr") || product.titleAr}
        </h1>
        <span className="text-xs text-muted" aria-live="polite">
          {save.pending
            ? t("saving")
            : formState.isDirty
              ? status === "draft"
                ? t("autosavePending")
                : t("unsaved")
              : t("allSaved")}
        </span>
        <a
          href={`/api/admin/preview?slug=${encodeURIComponent(product.slug)}`}
          target="_blank"
          rel="noopener"
          className="inline-flex items-center gap-1.5 rounded-md border border-line px-3 py-2 text-sm hover:bg-surface-2"
        >
          <ExternalLink aria-hidden className="size-4" />
          {t("products.preview")}
        </a>
        <Button
          onClick={() =>
            duplicate.run(
              { id: product.id },
              {
                success: t("products.duplicated"),
                onSuccess: ({ id }) => router.push(`/admin/products/${id}`),
              },
            )
          }
          pending={duplicate.pending}
        >
          <Copy aria-hidden className="size-4" />
          {t("products.duplicate")}
        </Button>
        {product.status === "draft" ? (
          <Button
            variant="danger"
            pending={remove.pending}
            onClick={() => {
              if (!window.confirm(t("products.confirmDelete"))) return;
              void remove.run(
                { id: product.id },
                { success: t("products.deleted"), onSuccess: () => router.push("/admin/products") },
              );
            }}
          >
            <Trash2 aria-hidden className="size-4" />
            {t("delete")}
          </Button>
        ) : null}
        <Button type="submit" variant="primary" pending={save.pending}>
          {t("save")}
        </Button>
      </div>
      <Tabs tabs={tabs} />
    </form>
  );
}

/** Live Google result preview (§8 SEO tab), with the lengths Google usually shows. */
function GooglePreview({
  title,
  description,
  slug,
}: {
  title: string;
  description: string;
  slug: string;
}) {
  const t = useTranslations("Admin.products");
  const host = new URL(publicEnv.NEXT_PUBLIC_SITE_URL).host;
  const fullTitle = `${title} | ${BRAND.ar}`;
  const cut = (s: string, n: number) => (s.length > n ? `${s.slice(0, n - 1)}…` : s);
  return (
    <section
      aria-label={t("googlePreview")}
      className="rounded-lg border border-line bg-white p-4 text-start"
      dir="rtl"
    >
      <p className="mb-2 text-xs text-zinc-500">{t("googlePreview")}</p>
      <p dir="ltr" className="text-end text-xs text-zinc-600">
        {host} › ar › shop › {slug}
      </p>
      <p className="text-lg text-[#1a0dab]">{cut(fullTitle, 60)}</p>
      <p className="text-sm text-zinc-700">
        {description ? (
          cut(description, 160)
        ) : (
          <span className="text-zinc-400">{t("googleNoDescription")}</span>
        )}
      </p>
      <p className="mt-2 text-xs text-zinc-500">
        {t("googleLengths", { title: fullTitle.length, description: description.length })}
      </p>
    </section>
  );
}
