"use client";

import { Plus } from "lucide-react";
import { useTranslations } from "next-intl";
import { useState } from "react";

import { CONTENT_KINDS, VIDEO_PROVIDERS } from "@/db/schema/enums";
import { saveContentsAction, saveFaqsAction, saveVideosAction } from "@/lib/actions/admin/products";

import { ImageField } from "../editors/image-field";
import { type Keyed, SortableList, stripKeys, withKeys } from "../editors/sortable-list";
import { Bilingual, SelectField, TextArea, TextField } from "../ui/fields";
import { Button } from "../ui/primitives";
import { useAdminAction } from "../ui/use-admin-action";
import { useValidationMessage } from "../ui/validation";

type Content = {
  titleAr: string;
  titleEn: string;
  kind: (typeof CONTENT_KINDS)[number];
  count: string;
  previewImage: string | null;
};
type Faq = { qAr: string; qEn: string; aAr: string; aEn: string };
type Video = {
  provider: (typeof VIDEO_PROVIDERS)[number];
  videoRef: string;
  durationMinutes: string;
};

export type ListData = { contents: Content[]; faqs: Faq[]; videos: Video[] };

/** Field errors from the server come back as "items.2.titleAr". */
export function useItemErrors(fieldErrors: Record<string, string[]>) {
  const msg = useValidationMessage();
  return (index: number, field: string) => msg(fieldErrors[`items.${index}.${field}`]?.[0]);
}

export function ListShell({
  children,
  onAdd,
  onSave,
  pending,
  addLabel,
  empty,
  isEmpty,
}: {
  children: React.ReactNode;
  onAdd: () => void;
  onSave: () => void;
  pending: boolean;
  addLabel: string;
  empty: string;
  isEmpty: boolean;
}) {
  const t = useTranslations("Admin");
  return (
    <div className="space-y-4">
      {isEmpty ? <p className="text-sm text-muted">{empty}</p> : children}
      <div className="flex gap-2">
        <Button onClick={onAdd}>
          <Plus aria-hidden className="size-4" />
          {addLabel}
        </Button>
        <Button variant="primary" onClick={onSave} pending={pending}>
          {t("saveList")}
        </Button>
      </div>
    </div>
  );
}

export function ContentsEditor({ productId, initial }: { productId: string; initial: Content[] }) {
  const t = useTranslations("Admin");
  const [items, setItems] = useState<Keyed<Content>[]>(() => withKeys(initial));
  const action = useAdminAction(saveContentsAction);
  const fieldError = useItemErrors(action.fieldErrors);
  const set = (key: string, patch: Partial<Content>) =>
    setItems((list) => list.map((i) => (i.key === key ? { ...i, ...patch } : i)));

  return (
    <ListShell
      isEmpty={items.length === 0}
      empty={t("contents.empty")}
      addLabel={t("contents.add")}
      pending={action.pending}
      onAdd={() =>
        setItems((l) => [
          ...l,
          ...withKeys<Content>([
            { titleAr: "", titleEn: "", kind: "slides", count: "", previewImage: null },
          ]),
        ])
      }
      onSave={() => action.run({ productId, items: stripKeys(items) }, { success: t("saved") })}
    >
      <p className="text-sm text-muted">{t("contents.hint")}</p>
      <SortableList
        items={items}
        onChange={setItems}
        itemLabel={(item, i) => item.titleAr || t("contents.item", { n: i + 1 })}
        renderItem={(item, i) => (
          <div className="space-y-3">
            <Bilingual
              ar={
                <TextField
                  label={t("contents.titleAr")}
                  dir="rtl"
                  value={item.titleAr}
                  error={fieldError(i, "titleAr")}
                  onChange={(e) => set(item.key, { titleAr: e.target.value })}
                />
              }
              en={
                <TextField
                  label={t("contents.titleEn")}
                  dir="ltr"
                  value={item.titleEn}
                  onChange={(e) => set(item.key, { titleEn: e.target.value })}
                />
              }
            />
            <div className="grid gap-3 md:grid-cols-3">
              <SelectField
                label={t("contents.kind")}
                value={item.kind}
                options={CONTENT_KINDS.map((k) => ({ value: k, label: t(`contentKind.${k}`) }))}
                onChange={(e) => set(item.key, { kind: e.target.value as Content["kind"] })}
              />
              <TextField
                label={t("contents.count")}
                inputMode="numeric"
                dir="ltr"
                value={item.count}
                error={fieldError(i, "count")}
                onChange={(e) => set(item.key, { count: e.target.value })}
              />
              <ImageField
                label={t("contents.preview")}
                scope="product"
                value={item.previewImage}
                onChange={(previewImage) => set(item.key, { previewImage })}
              />
            </div>
          </div>
        )}
      />
    </ListShell>
  );
}

export function FaqsEditor({ productId, initial }: { productId: string; initial: Faq[] }) {
  const t = useTranslations("Admin");
  const [items, setItems] = useState<Keyed<Faq>[]>(() => withKeys(initial));
  const action = useAdminAction(saveFaqsAction);
  const fieldError = useItemErrors(action.fieldErrors);
  const set = (key: string, patch: Partial<Faq>) =>
    setItems((list) => list.map((i) => (i.key === key ? { ...i, ...patch } : i)));

  return (
    <ListShell
      isEmpty={items.length === 0}
      empty={t("faqs.empty")}
      addLabel={t("faqs.add")}
      pending={action.pending}
      onAdd={() =>
        setItems((l) => [...l, ...withKeys<Faq>([{ qAr: "", qEn: "", aAr: "", aEn: "" }])])
      }
      onSave={() => action.run({ productId, items: stripKeys(items) }, { success: t("saved") })}
    >
      <SortableList
        items={items}
        onChange={setItems}
        itemLabel={(item, i) => item.qAr || t("faqs.item", { n: i + 1 })}
        renderItem={(item, i) => (
          <div className="space-y-3">
            <Bilingual
              ar={
                <TextField
                  label={t("faqs.qAr")}
                  dir="rtl"
                  value={item.qAr}
                  error={fieldError(i, "qAr")}
                  onChange={(e) => set(item.key, { qAr: e.target.value })}
                />
              }
              en={
                <TextField
                  label={t("faqs.qEn")}
                  dir="ltr"
                  value={item.qEn}
                  onChange={(e) => set(item.key, { qEn: e.target.value })}
                />
              }
            />
            <Bilingual
              ar={
                <TextArea
                  label={t("faqs.aAr")}
                  dir="rtl"
                  rows={3}
                  value={item.aAr}
                  error={fieldError(i, "aAr")}
                  onChange={(e) => set(item.key, { aAr: e.target.value })}
                />
              }
              en={
                <TextArea
                  label={t("faqs.aEn")}
                  dir="ltr"
                  rows={3}
                  value={item.aEn}
                  onChange={(e) => set(item.key, { aEn: e.target.value })}
                />
              }
            />
          </div>
        )}
      />
    </ListShell>
  );
}

export function VideosEditor({ productId, initial }: { productId: string; initial: Video[] }) {
  const t = useTranslations("Admin");
  const [items, setItems] = useState<Keyed<Video>[]>(() => withKeys(initial));
  const action = useAdminAction(saveVideosAction);
  const fieldError = useItemErrors(action.fieldErrors);
  const set = (key: string, patch: Partial<Video>) =>
    setItems((list) => list.map((i) => (i.key === key ? { ...i, ...patch } : i)));

  return (
    <ListShell
      isEmpty={items.length === 0}
      empty={t("videos.empty")}
      addLabel={t("videos.add")}
      pending={action.pending}
      onAdd={() =>
        setItems((l) => [
          ...l,
          ...withKeys<Video>([{ provider: "youtube_unlisted", videoRef: "", durationMinutes: "" }]),
        ])
      }
      onSave={() => action.run({ productId, items: stripKeys(items) }, { success: t("saved") })}
    >
      <p className="text-sm text-muted">{t("videos.hint")}</p>
      <SortableList
        items={items}
        onChange={setItems}
        itemLabel={(item, i) => item.videoRef || t("videos.item", { n: i + 1 })}
        renderItem={(item, i) => (
          <div className="grid gap-3 md:grid-cols-3">
            <SelectField
              label={t("videos.provider")}
              value={item.provider}
              options={VIDEO_PROVIDERS.map((p) => ({ value: p, label: t(`videoProvider.${p}`) }))}
              onChange={(e) => set(item.key, { provider: e.target.value as Video["provider"] })}
            />
            <TextField
              label={t("videos.ref")}
              dir="ltr"
              value={item.videoRef}
              error={fieldError(i, "videoRef")}
              hint={t(`videos.refHint.${item.provider}`)}
              onChange={(e) => set(item.key, { videoRef: e.target.value })}
            />
            <TextField
              label={t("videos.duration")}
              inputMode="numeric"
              dir="ltr"
              value={item.durationMinutes}
              error={fieldError(i, "durationMinutes")}
              onChange={(e) => set(item.key, { durationMinutes: e.target.value })}
            />
          </div>
        )}
      />
    </ListShell>
  );
}
