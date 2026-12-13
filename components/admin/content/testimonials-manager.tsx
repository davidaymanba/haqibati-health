"use client";

import { Pencil, Plus, Trash2 } from "lucide-react";
import { useTranslations } from "next-intl";
import { useRouter } from "next/navigation";
import { useState } from "react";

import {
  deleteTestimonialAction,
  reorderTestimonialsAction,
  saveTestimonialAction,
} from "@/lib/actions/admin/content";

import { ImageField } from "../editors/image-field";
import { type Keyed, SortableList, withKeys } from "../editors/sortable-list";
import { Dialog } from "../ui/dialog";
import { Bilingual, CheckboxField, TextArea, TextField } from "../ui/fields";
import { Badge, Button } from "../ui/primitives";
import { useAdminAction } from "../ui/use-admin-action";
import { useValidationMessage } from "../ui/validation";
import { useDirtyValue, useUnsavedChanges } from "../ui/unsaved";

export type TestimonialRow = {
  id: string;
  name: string;
  roleAr: string;
  roleEn: string;
  quoteAr: string;
  quoteEn: string;
  photo: string | null;
  consent: boolean;
  consentLabel: string | null;
  isPublished: boolean;
};

type FormValues = Omit<TestimonialRow, "id" | "consentLabel"> & { id?: string };

const EMPTY: FormValues = {
  name: "",
  roleAr: "",
  roleEn: "",
  quoteAr: "",
  quoteEn: "",
  photo: null,
  consent: false,
  isPublished: false,
};

function TestimonialForm({ initial, onDone }: { initial: FormValues; onDone: () => void }) {
  const t = useTranslations("Admin");
  const msg = useValidationMessage();
  const save = useAdminAction(saveTestimonialAction);
  const [v, setV] = useState(initial);
  useDirtyValue(v); // closing the dialog asks before discarding
  const err = (k: string) => msg(save.fieldErrors[k]?.[0]);
  return (
    <form
      className="space-y-4"
      onSubmit={(e) => {
        e.preventDefault();
        void save.run(v, { success: t("saved"), onSuccess: onDone });
      }}
    >
      <TextField
        label={t("content.testimonials.name")}
        required
        value={v.name}
        onChange={(e) => setV({ ...v, name: e.target.value })}
        error={err("name")}
      />
      <Bilingual
        ar={
          <TextField
            label={t("content.testimonials.roleAr")}
            dir="rtl"
            value={v.roleAr}
            onChange={(e) => setV({ ...v, roleAr: e.target.value })}
            error={err("roleAr")}
          />
        }
        en={
          <TextField
            label={t("content.testimonials.roleEn")}
            dir="ltr"
            value={v.roleEn}
            onChange={(e) => setV({ ...v, roleEn: e.target.value })}
            error={err("roleEn")}
          />
        }
      />
      <Bilingual
        ar={
          <TextArea
            label={t("content.testimonials.quoteAr")}
            dir="rtl"
            rows={4}
            required
            value={v.quoteAr}
            onChange={(e) => setV({ ...v, quoteAr: e.target.value })}
            error={err("quoteAr")}
          />
        }
        en={
          <TextArea
            label={t("content.testimonials.quoteEn")}
            dir="ltr"
            rows={4}
            value={v.quoteEn}
            onChange={(e) => setV({ ...v, quoteEn: e.target.value })}
            error={err("quoteEn")}
          />
        }
      />
      <ImageField
        label={t("content.testimonials.photo")}
        scope="content"
        value={v.photo}
        onChange={(photo) => setV({ ...v, photo })}
      />
      <div className="space-y-2 rounded-md border border-warn-amber/40 bg-warn-amber/5 p-3">
        <CheckboxField
          label={t("content.testimonials.consent")}
          hint={t("content.testimonials.consentHint")}
          checked={v.consent}
          onChange={(e) =>
            setV({
              ...v,
              consent: e.target.checked,
              isPublished: e.target.checked && v.isPublished,
            })
          }
        />
        {err("consent") ? (
          <p role="alert" className="text-xs text-pulse-red">
            {err("consent")}
          </p>
        ) : null}
        <CheckboxField
          label={t("content.testimonials.publish")}
          checked={v.isPublished}
          disabled={!v.consent}
          onChange={(e) => setV({ ...v, isPublished: e.target.checked })}
        />
      </div>
      <Button type="submit" variant="primary" pending={save.pending}>
        {t("save")}
      </Button>
    </form>
  );
}

export function TestimonialsManager({ rows }: { rows: TestimonialRow[] }) {
  const t = useTranslations("Admin");
  const router = useRouter();
  const [items, setItems] = useState<Keyed<TestimonialRow>[]>(() => withKeys(rows));
  const [moved, setMoved] = useState(false);
  useUnsavedChanges(moved);
  const [editing, setEditing] = useState<FormValues | null>(null);
  const reorder = useAdminAction(reorderTestimonialsAction);
  const remove = useAdminAction(deleteTestimonialAction);
  const done = () => {
    setEditing(null);
    router.refresh();
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-2">
        <Button variant="primary" onClick={() => setEditing(EMPTY)}>
          <Plus aria-hidden className="size-4" />
          {t("content.testimonials.add")}
        </Button>
        {moved ? (
          <Button
            pending={reorder.pending}
            onClick={() =>
              reorder.run(
                { ids: items.map((i) => i.id) },
                { success: t("saved"), onSuccess: () => setMoved(false) },
              )
            }
          >
            {t("content.saveOrder")}
          </Button>
        ) : null}
      </div>
      {items.length === 0 ? (
        <p className="text-sm text-muted">{t("content.testimonials.empty")}</p>
      ) : (
        <SortableList
          items={items}
          removable={false}
          onChange={(next) => {
            setItems(next);
            setMoved(true);
          }}
          itemLabel={(item) => item.name}
          renderItem={(item) => (
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="min-w-0 flex-1 space-y-1">
                <p className="font-bold">
                  {item.name}
                  {item.roleAr ? (
                    <span className="font-normal text-muted"> · {item.roleAr}</span>
                  ) : null}
                </p>
                <p className="line-clamp-2 text-sm text-muted">«{item.quoteAr}»</p>
                <div className="flex flex-wrap gap-2 text-xs">
                  {item.isPublished ? (
                    <Badge tone="green">{t("content.published")}</Badge>
                  ) : (
                    <Badge tone="neutral">{t("content.hidden")}</Badge>
                  )}
                  {item.consent ? (
                    <Badge tone="blue">{item.consentLabel}</Badge>
                  ) : (
                    <Badge tone="amber">{t("content.testimonials.noConsent")}</Badge>
                  )}
                  {!item.quoteEn ? <Badge tone="amber">{t("content.missingEnglish")}</Badge> : null}
                </div>
              </div>
              <div className="flex gap-1">
                <Button
                  variant="ghost"
                  className="px-2"
                  aria-label={`${t("content.edit")} ${item.name}`}
                  onClick={() => setEditing(item)}
                >
                  <Pencil aria-hidden className="size-4" />
                </Button>
                <Button
                  variant="ghost"
                  className="px-2 text-pulse-red"
                  pending={remove.pending}
                  aria-label={`${t("content.delete")} ${item.name}`}
                  onClick={() => {
                    if (!window.confirm(t("content.deleteConfirm", { name: item.name }))) return;
                    void remove.run(
                      { id: item.id },
                      { success: t("content.deleted"), onSuccess: done },
                    );
                  }}
                >
                  <Trash2 aria-hidden className="size-4" />
                </Button>
              </div>
            </div>
          )}
        />
      )}
      <Dialog
        open={editing !== null}
        onClose={() => setEditing(null)}
        title={editing?.id ? editing.name : t("content.testimonials.add")}
        wide
      >
        {editing ? <TestimonialForm initial={editing} onDone={done} /> : null}
      </Dialog>
    </div>
  );
}
