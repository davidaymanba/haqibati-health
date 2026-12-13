"use client";

import { useTranslations } from "next-intl";
import { useState } from "react";

import { saveHeroAction, saveRichBlockAction } from "@/lib/actions/admin/content";
import type { TiptapDoc } from "@/db/schema/catalog";
import type { HeroText, RichBlockKey } from "@/lib/validation/admin/content";

import { RichTextEditor } from "../editors/rich-text-editor";
import { Bilingual, TextArea, TextField } from "../ui/fields";
import { Button } from "../ui/primitives";
import { useAdminAction } from "../ui/use-admin-action";
import { useValidationMessage } from "../ui/validation";
import { useDirtyValue } from "../ui/unsaved";

type HeroValues = { eyebrow: string; title: string; body: string };
const toValues = (v: HeroText | null): HeroValues => ({
  eyebrow: v?.eyebrow ?? "",
  title: v?.title ?? "",
  body: v?.body ?? "",
});

/** Home hero copy. Empty fields keep the default wording, shown as placeholders. */
export function HeroEditor({
  initial,
  defaults,
}: {
  initial: { ar: HeroText | null; en: HeroText | null };
  defaults: { ar: HeroValues; en: HeroValues };
}) {
  const t = useTranslations("Admin");
  const msg = useValidationMessage();
  const save = useAdminAction(saveHeroAction);
  const [ar, setAr] = useState(toValues(initial.ar));
  const [en, setEn] = useState(toValues(initial.en));
  const { markSaved } = useDirtyValue({ ar, en });
  const fields = (lang: "ar" | "en") => {
    const v = lang === "ar" ? ar : en;
    const set = lang === "ar" ? setAr : setEn;
    const dir = lang === "ar" ? "rtl" : "ltr";
    const d = defaults[lang];
    const err = (f: string) => msg(save.fieldErrors[`${lang}.${f}`]?.[0]);
    return (
      <div className="space-y-3">
        <TextField
          label={t(`content.hero.eyebrow_${lang}`)}
          dir={dir}
          value={v.eyebrow}
          placeholder={d.eyebrow}
          onChange={(e) => set({ ...v, eyebrow: e.target.value })}
          error={err("eyebrow")}
        />
        <TextField
          label={t(`content.hero.title_${lang}`)}
          dir={dir}
          value={v.title}
          placeholder={d.title}
          onChange={(e) => set({ ...v, title: e.target.value })}
          error={err("title")}
        />
        <TextArea
          label={t(`content.hero.body_${lang}`)}
          dir={dir}
          rows={3}
          value={v.body}
          placeholder={d.body}
          onChange={(e) => set({ ...v, body: e.target.value })}
          error={err("body")}
        />
      </div>
    );
  };
  return (
    <form
      className="space-y-4"
      onSubmit={(e) => {
        e.preventDefault();
        void save.run({ ar, en }, { success: t("saved"), onSuccess: markSaved });
      }}
    >
      <p className="text-sm text-muted">{t("content.hero.hint")}</p>
      <Bilingual ar={fields("ar")} en={fields("en")} />
      <Button type="submit" variant="primary" pending={save.pending}>
        {t("save")}
      </Button>
    </form>
  );
}

/** A legal page (Arabic and English side by side). */
export function RichBlockEditor({
  blockKey,
  initial,
}: {
  blockKey: RichBlockKey;
  initial: { ar: TiptapDoc | null; en: TiptapDoc | null };
}) {
  const t = useTranslations("Admin");
  const msg = useValidationMessage();
  const save = useAdminAction(saveRichBlockAction);
  const [ar, setAr] = useState(initial.ar);
  const [en, setEn] = useState(initial.en);
  const { markSaved } = useDirtyValue({ ar, en });
  return (
    <form
      className="space-y-4"
      onSubmit={(e) => {
        e.preventDefault();
        void save.run(
          { key: blockKey, valueAr: ar, valueEn: en },
          { success: t("saved"), onSuccess: markSaved },
        );
      }}
    >
      <Bilingual
        ar={
          <RichTextEditor
            label={t("content.arabic")}
            dir="rtl"
            value={ar}
            onChange={setAr}
            error={msg(save.fieldErrors.valueAr?.[0])}
          />
        }
        en={
          <RichTextEditor
            label={t("content.english")}
            dir="ltr"
            value={en}
            onChange={setEn}
            error={msg(save.fieldErrors.valueEn?.[0])}
          />
        }
      />
      <Button type="submit" variant="primary" pending={save.pending}>
        {t("save")}
      </Button>
    </form>
  );
}
