"use client";

import { useTranslations } from "next-intl";
import { useState } from "react";

import { saveSiteFaqsAction } from "@/lib/actions/admin/content";
import type { FAQ_PAGES } from "@/lib/validation/admin/content";

import { type Keyed, SortableList, stripKeys, withKeys } from "../editors/sortable-list";
import { ListShell, useItemErrors } from "../products/list-editors";
import { Bilingual, CheckboxField, TextArea, TextField } from "../ui/fields";
import { useAdminAction } from "../ui/use-admin-action";
import { useDirtyValue } from "../ui/unsaved";

type Faq = { qAr: string; qEn: string; aAr: string; aEn: string; isPublished: boolean };

export function SiteFaqsEditor({
  page,
  initial,
}: {
  page: (typeof FAQ_PAGES)[number];
  initial: Faq[];
}) {
  const t = useTranslations("Admin");
  const [items, setItems] = useState<Keyed<Faq>[]>(() => withKeys(initial));
  const { markSaved } = useDirtyValue(items);
  const action = useAdminAction(saveSiteFaqsAction);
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
        setItems((l) => [
          ...l,
          ...withKeys<Faq>([{ qAr: "", qEn: "", aAr: "", aEn: "", isPublished: true }]),
        ])
      }
      onSave={() =>
        action.run({ page, items: stripKeys(items) }, { success: t("saved"), onSuccess: markSaved })
      }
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
                  error={fieldError(i, "qEn")}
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
                  error={fieldError(i, "aEn")}
                  onChange={(e) => set(item.key, { aEn: e.target.value })}
                />
              }
            />
            <CheckboxField
              label={t("content.showOnSite")}
              checked={item.isPublished}
              onChange={(e) => set(item.key, { isPublished: e.target.checked })}
            />
          </div>
        )}
      />
    </ListShell>
  );
}
