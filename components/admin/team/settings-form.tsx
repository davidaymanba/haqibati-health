"use client";

import { useTranslations } from "next-intl";
import { useState } from "react";

import { saveSettingsAction } from "@/lib/actions/admin/team";
import { SOCIAL_NETWORKS } from "@/lib/settings/schema";
import type { SettingsFormInput } from "@/lib/validation/admin/settings";

import { Bilingual, CheckboxField, FormSection, TextField } from "../ui/fields";
import { Button } from "../ui/primitives";
import { useAdminAction } from "../ui/use-admin-action";
import { useValidationMessage } from "../ui/validation";
import { useDirtyValue } from "../ui/unsaved";

/** Contact, social and announcement settings. Blank fields hide what depends on them. */
export function SettingsForm({ initial }: { initial: SettingsFormInput }) {
  const t = useTranslations("Admin");
  const msg = useValidationMessage();
  const save = useAdminAction(saveSettingsAction);
  const [v, setV] = useState(initial);
  const { markSaved } = useDirtyValue(v);
  const err = (k: string) => msg(save.fieldErrors[k]?.[0]);
  const a = v.announcement;
  const setA = (patch: Partial<typeof a>) => setV({ ...v, announcement: { ...a, ...patch } });
  return (
    <form
      className="space-y-8"
      onSubmit={(e) => {
        e.preventDefault();
        void save.run(v, { success: t("saved"), onSuccess: markSaved });
      }}
    >
      <FormSection title={t("settings.contact")}>
        <div className="grid gap-4 md:grid-cols-3">
          <TextField
            label={t("settings.phone")}
            dir="ltr"
            inputMode="tel"
            placeholder="+9665…"
            value={v.phone}
            onChange={(e) => setV({ ...v, phone: e.target.value })}
            error={err("phone")}
          />
          <TextField
            label={t("settings.whatsapp")}
            dir="ltr"
            inputMode="tel"
            placeholder="+9665…"
            value={v.whatsapp}
            onChange={(e) => setV({ ...v, whatsapp: e.target.value })}
            error={err("whatsapp")}
            hint={t("settings.whatsappHint")}
          />
          <TextField
            label={t("settings.email")}
            type="email"
            dir="ltr"
            value={v.email}
            onChange={(e) => setV({ ...v, email: e.target.value })}
            error={err("email")}
          />
        </div>
      </FormSection>
      <FormSection title={t("settings.social")}>
        <div className="grid gap-4 md:grid-cols-2">
          {SOCIAL_NETWORKS.map((n) => (
            <TextField
              key={n}
              label={t(`settings.networks.${n}`)}
              dir="ltr"
              placeholder="https://"
              value={v.social[n] ?? ""}
              onChange={(e) => setV({ ...v, social: { ...v.social, [n]: e.target.value } })}
              error={err(`social.${n}`)}
            />
          ))}
        </div>
      </FormSection>
      <FormSection title={t("settings.announcement")}>
        <CheckboxField
          label={t("settings.announcementOn")}
          checked={a.enabled}
          onChange={(e) => setA({ enabled: e.target.checked })}
        />
        <Bilingual
          ar={
            <TextField
              label={t("settings.announcementAr")}
              dir="rtl"
              value={a.textAr}
              onChange={(e) => setA({ textAr: e.target.value })}
              error={err("announcement.textAr")}
            />
          }
          en={
            <TextField
              label={t("settings.announcementEn")}
              dir="ltr"
              value={a.textEn}
              onChange={(e) => setA({ textEn: e.target.value })}
              error={err("announcement.textEn")}
            />
          }
        />
        <TextField
          label={t("settings.announcementLink")}
          dir="ltr"
          placeholder="/shop"
          value={a.href}
          onChange={(e) => setA({ href: e.target.value })}
          error={err("announcement.href")}
          hint={t("settings.announcementLinkHint")}
        />
      </FormSection>
      <Button type="submit" variant="primary" pending={save.pending}>
        {t("save")}
      </Button>
    </form>
  );
}
