"use client";

import { Pencil, Plus, Trash2 } from "lucide-react";
import { useTranslations } from "next-intl";
import { useRouter } from "next/navigation";
import { useState } from "react";

import { deleteRedirectAction, saveRedirectAction } from "@/lib/actions/admin/marketing";

import { Dialog } from "../ui/dialog";
import { SelectField, TextField } from "../ui/fields";
import { Button } from "../ui/primitives";
import { useToast } from "../ui/toast";
import { useAdminAction } from "../ui/use-admin-action";
import { useValidationMessage } from "../ui/validation";
import { useDirtyValue } from "../ui/unsaved";

type Values = { id?: string; fromPath: string; toPath: string; code: number };

function RedirectForm({ initial, onDone }: { initial: Values; onDone: () => void }) {
  const t = useTranslations("Admin.redirects");
  const toast = useToast();
  const msg = useValidationMessage();
  const save = useAdminAction(saveRedirectAction);
  const [v, setV] = useState(initial);
  useDirtyValue(v); // closing the dialog asks before discarding
  return (
    <form
      className="space-y-4"
      onSubmit={(e) => {
        e.preventDefault();
        void save.run(v, {
          onSuccess: (r) => {
            toast(
              "success",
              r.toPath !== v.toPath
                ? t("flattened", { to: r.toPath })
                : r.repointed > 0
                  ? t("repointed", { n: r.repointed })
                  : t("saved"),
            );
            onDone();
          },
        });
      }}
    >
      <TextField
        label={t("from")}
        dir="ltr"
        required
        placeholder="/old-page"
        value={v.fromPath}
        onChange={(e) => setV({ ...v, fromPath: e.target.value })}
        error={msg(save.fieldErrors.fromPath?.[0])}
        hint={t("fromHint")}
      />
      <TextField
        label={t("to")}
        dir="ltr"
        required
        placeholder="/ar/shop/…"
        value={v.toPath}
        onChange={(e) => setV({ ...v, toPath: e.target.value })}
        error={msg(save.fieldErrors.toPath?.[0])}
        hint={t("toHint")}
      />
      <SelectField
        label={t("code")}
        value={String(v.code)}
        onChange={(e) => setV({ ...v, code: Number(e.target.value) })}
        options={[301, 308, 302, 307].map((c) => ({
          value: String(c),
          label: t(`codes.${c}` as "codes.301"),
        }))}
      />
      <Button type="submit" variant="primary" pending={save.pending}>
        {t("save")}
      </Button>
    </form>
  );
}

export function NewRedirectButton() {
  const t = useTranslations("Admin.redirects");
  const router = useRouter();
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button variant="primary" onClick={() => setOpen(true)}>
        <Plus aria-hidden className="size-4" />
        {t("new")}
      </Button>
      <Dialog open={open} onClose={() => setOpen(false)} title={t("new")}>
        {open ? (
          <RedirectForm
            initial={{ fromPath: "", toPath: "", code: 301 }}
            onDone={() => {
              setOpen(false);
              router.refresh();
            }}
          />
        ) : null}
      </Dialog>
    </>
  );
}

export function RedirectRowActions({ row }: { row: Required<Values> }) {
  const t = useTranslations("Admin.redirects");
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const remove = useAdminAction(deleteRedirectAction);
  return (
    <div className="flex justify-end gap-1">
      <Button
        variant="ghost"
        className="px-2"
        aria-label={`${t("edit")} ${row.fromPath}`}
        onClick={() => setOpen(true)}
      >
        <Pencil aria-hidden className="size-4" />
      </Button>
      <Button
        variant="ghost"
        className="px-2 text-pulse-red"
        pending={remove.pending}
        aria-label={`${t("delete")} ${row.fromPath}`}
        onClick={() => {
          if (!window.confirm(t("deleteConfirm", { from: row.fromPath }))) return;
          void remove.run(
            { id: row.id },
            { success: t("deleted"), onSuccess: () => router.refresh() },
          );
        }}
      >
        <Trash2 aria-hidden className="size-4" />
      </Button>
      <Dialog open={open} onClose={() => setOpen(false)} title={t("edit")}>
        {open ? (
          <RedirectForm
            initial={row}
            onDone={() => {
              setOpen(false);
              router.refresh();
            }}
          />
        ) : null}
      </Dialog>
    </div>
  );
}
