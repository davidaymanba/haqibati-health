"use client";

import { Pencil, Plus, Trash2, X } from "lucide-react";
import { useTranslations } from "next-intl";
import { useRouter } from "next/navigation";
import { useState } from "react";

import {
  deleteQuizQuestionAction,
  reorderQuizAction,
  saveQuizQuestionAction,
  setQuizStatusAction,
} from "@/lib/actions/admin/content";

import { formatNumber } from "@/lib/admin/format";

import { type Keyed, SortableList, withKeys } from "../editors/sortable-list";
import { Dialog } from "../ui/dialog";
import { Bilingual, TextArea, TextField } from "../ui/fields";
import { Badge, Button } from "../ui/primitives";
import { useAdminAction } from "../ui/use-admin-action";
import { useValidationMessage } from "../ui/validation";
import { useDirtyValue, useUnsavedChanges } from "../ui/unsaved";

export type QuizRow = {
  id: string;
  promptAr: string;
  promptEn: string;
  options: { ar: string; en: string }[];
  correctIndex: number;
  explanationAr: string;
  explanationEn: string;
  source: string;
  status: "draft" | "published";
};

type FormValues = Omit<QuizRow, "id" | "status"> & { id?: string; status?: QuizRow["status"] };

const EMPTY: FormValues = {
  promptAr: "",
  promptEn: "",
  options: [
    { ar: "", en: "" },
    { ar: "", en: "" },
    { ar: "", en: "" },
    { ar: "", en: "" },
  ],
  correctIndex: 0,
  explanationAr: "",
  explanationEn: "",
  source: "",
};

function QuestionForm({ initial, onDone }: { initial: FormValues; onDone: () => void }) {
  const t = useTranslations("Admin");
  const msg = useValidationMessage();
  const save = useAdminAction(saveQuizQuestionAction);
  const [v, setV] = useState(initial);
  useDirtyValue(v); // closing the dialog asks before discarding
  const err = (k: string) => msg(save.fieldErrors[k]?.[0]);
  const setOption = (i: number, patch: Partial<{ ar: string; en: string }>) =>
    setV({ ...v, options: v.options.map((o, j) => (j === i ? { ...o, ...patch } : o)) });
  return (
    <form
      className="space-y-4"
      onSubmit={(e) => {
        e.preventDefault();
        void save.run(
          {
            id: v.id,
            promptAr: v.promptAr,
            promptEn: v.promptEn,
            options: v.options,
            correctIndex: v.correctIndex,
            explanationAr: v.explanationAr,
            explanationEn: v.explanationEn,
            source: v.source,
          },
          { success: t("saved"), onSuccess: onDone },
        );
      }}
    >
      {initial.status === "published" ? (
        <p role="note" className="rounded-md bg-warn-amber/10 p-2 text-xs text-warn-amber">
          {t("content.quiz.editBackToDraft")}
        </p>
      ) : null}
      <Bilingual
        ar={
          <TextArea
            label={t("content.quiz.promptAr")}
            dir="rtl"
            rows={2}
            required
            value={v.promptAr}
            onChange={(e) => setV({ ...v, promptAr: e.target.value })}
            error={err("promptAr")}
          />
        }
        en={
          <TextArea
            label={t("content.quiz.promptEn")}
            dir="ltr"
            rows={2}
            value={v.promptEn}
            onChange={(e) => setV({ ...v, promptEn: e.target.value })}
            error={err("promptEn")}
          />
        }
      />
      <fieldset className="space-y-2">
        <legend className="text-sm font-medium">{t("content.quiz.options")}</legend>
        {err("options") ? (
          <p role="alert" className="text-xs text-pulse-red">
            {err("options")}
          </p>
        ) : null}
        {v.options.map((o, i) => (
          <div key={i} className="flex flex-wrap items-end gap-2 rounded-md border border-line p-2">
            <label className="flex items-center gap-1.5 pb-2 text-xs">
              <input
                type="radio"
                name="correct"
                checked={v.correctIndex === i}
                onChange={() => setV({ ...v, correctIndex: i })}
                className="accent-[var(--vital-green)]"
              />
              {t("content.quiz.correct")}
            </label>
            <TextField
              className="min-w-40 flex-1"
              label={t("content.quiz.optionAr", { n: i + 1 })}
              dir="rtl"
              value={o.ar}
              onChange={(e) => setOption(i, { ar: e.target.value })}
              error={err(`options.${i}.ar`)}
            />
            <TextField
              className="min-w-40 flex-1"
              label={t("content.quiz.optionEn", { n: i + 1 })}
              dir="ltr"
              value={o.en}
              onChange={(e) => setOption(i, { en: e.target.value })}
              error={err(`options.${i}.en`)}
            />
            {v.options.length > 2 ? (
              <Button
                variant="ghost"
                className="px-2"
                aria-label={t("content.quiz.removeOption", { n: i + 1 })}
                onClick={() =>
                  setV({
                    ...v,
                    options: v.options.filter((_, j) => j !== i),
                    correctIndex:
                      v.correctIndex === i
                        ? 0
                        : v.correctIndex > i
                          ? v.correctIndex - 1
                          : v.correctIndex,
                  })
                }
              >
                <X aria-hidden className="size-4" />
              </Button>
            ) : null}
          </div>
        ))}
        {v.options.length < 6 ? (
          <Button
            variant="ghost"
            className="text-xs"
            onClick={() => setV({ ...v, options: [...v.options, { ar: "", en: "" }] })}
          >
            <Plus aria-hidden className="size-3.5" />
            {t("content.quiz.addOption")}
          </Button>
        ) : null}
      </fieldset>
      <Bilingual
        ar={
          <TextArea
            label={t("content.quiz.explanationAr")}
            dir="rtl"
            rows={3}
            value={v.explanationAr}
            onChange={(e) => setV({ ...v, explanationAr: e.target.value })}
            error={err("explanationAr")}
          />
        }
        en={
          <TextArea
            label={t("content.quiz.explanationEn")}
            dir="ltr"
            rows={3}
            value={v.explanationEn}
            onChange={(e) => setV({ ...v, explanationEn: e.target.value })}
            error={err("explanationEn")}
          />
        }
      />
      <TextField
        label={t("content.quiz.source")}
        hint={t("content.quiz.sourceHint")}
        value={v.source}
        onChange={(e) => setV({ ...v, source: e.target.value })}
        error={err("source")}
      />
      <Button type="submit" variant="primary" pending={save.pending}>
        {t("save")}
      </Button>
    </form>
  );
}

export function QuizManager({ rows }: { rows: QuizRow[] }) {
  const t = useTranslations("Admin");
  const router = useRouter();
  const [items, setItems] = useState<Keyed<QuizRow>[]>(() => withKeys(rows));
  const [moved, setMoved] = useState(false);
  useUnsavedChanges(moved);
  const [editing, setEditing] = useState<FormValues | null>(null);
  const reorder = useAdminAction(reorderQuizAction);
  const status = useAdminAction(setQuizStatusAction);
  const remove = useAdminAction(deleteQuizQuestionAction);
  const done = () => {
    setEditing(null);
    router.refresh();
  };
  const drafts = items.filter((i) => i.status === "draft").length;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        <Button variant="primary" onClick={() => setEditing(EMPTY)}>
          <Plus aria-hidden className="size-4" />
          {t("content.quiz.add")}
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
        {drafts > 0 ? (
          <Badge tone="amber">{t("content.quiz.awaiting", { n: formatNumber(drafts) })}</Badge>
        ) : null}
      </div>
      {items.length === 0 ? (
        <p className="text-sm text-muted">{t("content.quiz.empty")}</p>
      ) : (
        <SortableList
          items={items}
          removable={false}
          onChange={(next) => {
            setItems(next);
            setMoved(true);
          }}
          itemLabel={(item, i) => t("content.quiz.item", { n: i + 1 })}
          renderItem={(item) => (
            <div className="space-y-2">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <p className="min-w-0 flex-1 font-medium">{item.promptAr}</p>
                <div className="flex items-center gap-1">
                  {item.status === "published" ? (
                    <Badge tone="green">{t("content.published")}</Badge>
                  ) : (
                    <Badge tone="amber">{t("content.quiz.draft")}</Badge>
                  )}
                  <Button
                    variant={item.status === "draft" ? "primary" : "secondary"}
                    className="px-2.5 py-1 text-xs"
                    onClick={() => {
                      // Optimistic: flip now, revert if the server refuses.
                      const prev = item.status;
                      const next = prev === "draft" ? "published" : "draft";
                      const flip = (to: QuizRow["status"]) =>
                        setItems((list) =>
                          list.map((i) => (i.id === item.id ? { ...i, status: to } : i)),
                        );
                      flip(next);
                      void status
                        .run(
                          { id: item.id, status: next },
                          { success: t("saved"), onSuccess: () => router.refresh() },
                        )
                        .then((r) => {
                          if (!r.ok) flip(prev);
                        });
                    }}
                  >
                    {item.status === "draft"
                      ? t("content.quiz.publish")
                      : t("content.quiz.unpublish")}
                  </Button>
                  <Button
                    variant="ghost"
                    className="px-2"
                    aria-label={`${t("content.edit")} ${item.promptAr.slice(0, 40)}`}
                    onClick={() => setEditing(item)}
                  >
                    <Pencil aria-hidden className="size-4" />
                  </Button>
                  <Button
                    variant="ghost"
                    className="px-2 text-pulse-red"
                    pending={remove.pending}
                    aria-label={`${t("content.delete")} ${item.promptAr.slice(0, 40)}`}
                    onClick={() => {
                      if (!window.confirm(t("content.quiz.deleteConfirm"))) return;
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
              <ol className="list-inside list-[arabic-indic] space-y-0.5 text-sm">
                {item.options.map((o, i) => (
                  <li
                    key={i}
                    className={
                      i === item.correctIndex ? "font-bold text-vital-green" : "text-muted"
                    }
                  >
                    {o.ar}
                    {i === item.correctIndex ? (
                      <span className="sr-only"> ({t("content.quiz.correct")})</span>
                    ) : null}
                  </li>
                ))}
              </ol>
              {item.source ? (
                <p className="text-xs text-muted">
                  {t("content.quiz.source")}: {item.source}
                </p>
              ) : null}
            </div>
          )}
        />
      )}
      <Dialog
        open={editing !== null}
        onClose={() => setEditing(null)}
        title={editing?.id ? t("content.quiz.edit") : t("content.quiz.add")}
        wide
      >
        {editing ? <QuestionForm initial={editing} onDone={done} /> : null}
      </Dialog>
    </div>
  );
}
