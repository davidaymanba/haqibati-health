"use client";

import { useTranslations } from "next-intl";
import { useState } from "react";

import { saveStatsAction } from "@/lib/actions/admin/content";

import { type Keyed, SortableList, stripKeys, withKeys } from "../editors/sortable-list";
import { ListShell, useItemErrors } from "../products/list-editors";
import { TextField } from "../ui/fields";
import { useAdminAction } from "../ui/use-admin-action";
import { useDirtyValue } from "../ui/unsaved";

type Stat = {
  monitorLabel: string;
  labelAr: string;
  labelEn: string;
  value: string;
  suffix: string;
};

/** Home "vitals" numbers (§3.4). Real figures only: the section is hidden while the list is empty. */
export function StatsEditor({ initial }: { initial: Stat[] }) {
  const t = useTranslations("Admin");
  const [items, setItems] = useState<Keyed<Stat>[]>(() => withKeys(initial));
  const { markSaved } = useDirtyValue(items);
  const action = useAdminAction(saveStatsAction);
  const fieldError = useItemErrors(action.fieldErrors);
  const set = (key: string, patch: Partial<Stat>) =>
    setItems((list) => list.map((i) => (i.key === key ? { ...i, ...patch } : i)));
  return (
    <ListShell
      isEmpty={items.length === 0}
      empty={t("content.stats.empty")}
      addLabel={t("content.stats.add")}
      pending={action.pending}
      onAdd={() =>
        setItems((l) => [
          ...l,
          ...withKeys<Stat>([
            { monitorLabel: "", labelAr: "", labelEn: "", value: "", suffix: "" },
          ]),
        ])
      }
      onSave={() =>
        action.run({ items: stripKeys(items) }, { success: t("saved"), onSuccess: markSaved })
      }
    >
      <SortableList
        items={items}
        onChange={setItems}
        itemLabel={(item, i) => item.labelAr || t("content.stats.item", { n: i + 1 })}
        renderItem={(item, i) => (
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
            <TextField
              label={t("content.stats.value")}
              dir="ltr"
              inputMode="numeric"
              value={item.value}
              error={fieldError(i, "value")}
              onChange={(e) => set(item.key, { value: e.target.value })}
            />
            <TextField
              label={t("content.stats.suffix")}
              dir="ltr"
              placeholder="+"
              value={item.suffix}
              error={fieldError(i, "suffix")}
              onChange={(e) => set(item.key, { suffix: e.target.value })}
            />
            <TextField
              label={t("content.stats.monitorLabel")}
              dir="ltr"
              placeholder="HR"
              value={item.monitorLabel}
              error={fieldError(i, "monitorLabel")}
              onChange={(e) => set(item.key, { monitorLabel: e.target.value })}
            />
            <TextField
              label={t("content.stats.labelAr")}
              dir="rtl"
              value={item.labelAr}
              error={fieldError(i, "labelAr")}
              onChange={(e) => set(item.key, { labelAr: e.target.value })}
            />
            <TextField
              label={t("content.stats.labelEn")}
              dir="ltr"
              value={item.labelEn}
              error={fieldError(i, "labelEn")}
              onChange={(e) => set(item.key, { labelEn: e.target.value })}
            />
          </div>
        )}
      />
    </ListShell>
  );
}
