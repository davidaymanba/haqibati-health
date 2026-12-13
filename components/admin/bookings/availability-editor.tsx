"use client";

import { Plus, Trash2 } from "lucide-react";
import { useTranslations } from "next-intl";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";

import {
  addBlockedDateAction,
  removeBlockedDateAction,
  saveAvailabilityAction,
} from "@/lib/actions/admin/bookings";

import { TextField } from "../ui/fields";
import { Button } from "../ui/primitives";
import { useAdminAction } from "../ui/use-admin-action";
import { useValidationMessage } from "../ui/validation";

type Rule = { key: string; weekday: number; start: string; end: string; isActive: boolean };

const TIME =
  "rounded-md border border-line bg-background px-2 py-1.5 text-sm aria-[invalid=true]:border-pulse-red";

/**
 * Weekly hours (Riyadh). One card per weekday with any number of ranges; each range yields
 * 60-minute slots. Saved as a whole, so a half-edited week never goes live.
 */
export function AvailabilityEditor({
  initial,
  weekdays,
}: {
  initial: { weekday: number; start: string; end: string; isActive: boolean }[];
  /** Weekday names, index 0 = Sunday. */
  weekdays: string[];
}) {
  const t = useTranslations("Admin.availability");
  const router = useRouter();
  const msg = useValidationMessage();
  const save = useAdminAction(saveAvailabilityAction);
  const [rules, setRules] = useState<Rule[]>(() =>
    initial.map((r) => ({ ...r, key: crypto.randomUUID() })),
  );
  const [dirty, setDirty] = useState(false);
  useEffect(() => {
    if (!dirty) return;
    const warn = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);

  const update = (key: string, patch: Partial<Rule>) => {
    setRules((list) => list.map((r) => (r.key === key ? { ...r, ...patch } : r)));
    setDirty(true);
  };
  const errorOf = (key: string, field: "start" | "end") => {
    const i = rules.findIndex((r) => r.key === key);
    return msg(save.fieldErrors[`rules.${i}.${field}`]?.[0]);
  };

  return (
    <form
      className="space-y-4"
      onSubmit={(e) => {
        e.preventDefault();
        void save.run(
          {
            rules: rules.map((r) => ({
              weekday: r.weekday,
              start: r.start,
              end: r.end,
              isActive: r.isActive,
            })),
          },
          {
            success: t("saved"),
            onSuccess: () => {
              setDirty(false);
              router.refresh();
            },
          },
        );
      }}
    >
      <ol className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
        {weekdays.map((name, weekday) => {
          const dayRules = rules.filter((r) => r.weekday === weekday);
          return (
            <li key={weekday} className="rounded-lg border border-line bg-surface p-3">
              <fieldset>
                <legend className="mb-2 text-sm font-bold">{name}</legend>
                {dayRules.length === 0 ? (
                  <p className="mb-2 text-xs text-muted">{t("closed")}</p>
                ) : (
                  <ul className="mb-2 space-y-2">
                    {dayRules.map((r) => {
                      const startErr = errorOf(r.key, "start");
                      const endErr = errorOf(r.key, "end");
                      return (
                        <li key={r.key} className="space-y-1">
                          <div className="flex flex-wrap items-center gap-2 text-sm">
                            <label className="flex items-center gap-1">
                              <span className="text-muted">{t("from")}</span>
                              <input
                                type="time"
                                step={1800}
                                dir="ltr"
                                required
                                value={r.start}
                                aria-invalid={startErr ? true : undefined}
                                onChange={(e) => update(r.key, { start: e.target.value })}
                                className={TIME}
                              />
                            </label>
                            <label className="flex items-center gap-1">
                              <span className="text-muted">{t("to")}</span>
                              <input
                                type="time"
                                step={1800}
                                dir="ltr"
                                required
                                value={r.end}
                                aria-invalid={endErr ? true : undefined}
                                onChange={(e) => update(r.key, { end: e.target.value })}
                                className={TIME}
                              />
                            </label>
                            <label className="flex items-center gap-1 text-xs">
                              <input
                                type="checkbox"
                                checked={r.isActive}
                                onChange={(e) => update(r.key, { isActive: e.target.checked })}
                                className="size-4 accent-[var(--vital-green)]"
                              />
                              {t("active")}
                            </label>
                            <Button
                              variant="ghost"
                              className="px-2"
                              aria-label={t("removeRange", { day: name })}
                              onClick={() => {
                                setRules((list) => list.filter((x) => x.key !== r.key));
                                setDirty(true);
                              }}
                            >
                              <Trash2 aria-hidden className="size-4" />
                            </Button>
                          </div>
                          {startErr || endErr ? (
                            <p role="alert" className="text-xs text-pulse-red">
                              {startErr ?? endErr}
                            </p>
                          ) : null}
                        </li>
                      );
                    })}
                  </ul>
                )}
                <Button
                  variant="ghost"
                  className="px-2 py-1 text-xs"
                  onClick={() => {
                    setRules((list) => [
                      ...list,
                      {
                        key: crypto.randomUUID(),
                        weekday,
                        start: "17:00",
                        end: "21:00",
                        isActive: true,
                      },
                    ]);
                    setDirty(true);
                  }}
                >
                  <Plus aria-hidden className="size-3.5" />
                  {t("addRange")}
                  <span className="sr-only"> — {name}</span>
                </Button>
              </fieldset>
            </li>
          );
        })}
      </ol>
      <div className="flex items-center gap-3">
        <Button type="submit" variant="primary" pending={save.pending}>
          {t("save")}
        </Button>
        {dirty ? <span className="text-xs text-warn-amber">{t("unsaved")}</span> : null}
      </div>
    </form>
  );
}

export function BlockedDates({
  rows,
}: {
  rows: { id: string; day: string; label: string; reason: string | null }[];
}) {
  const t = useTranslations("Admin.availability");
  const router = useRouter();
  const msg = useValidationMessage();
  const add = useAdminAction(addBlockedDateAction);
  const remove = useAdminAction(removeBlockedDateAction);
  const [day, setDay] = useState("");
  const [reason, setReason] = useState("");
  return (
    <div className="space-y-4">
      <form
        className="flex flex-wrap items-end gap-3"
        onSubmit={(e) => {
          e.preventDefault();
          void add.run(
            { day, reason },
            {
              success: t("blockedAdded"),
              onSuccess: () => {
                setDay("");
                setReason("");
                router.refresh();
              },
            },
          );
        }}
      >
        <TextField
          label={t("day")}
          type="date"
          dir="ltr"
          required
          value={day}
          onChange={(e) => setDay(e.target.value)}
          error={msg(add.fieldErrors.day?.[0])}
        />
        <TextField
          label={t("reason")}
          value={reason}
          onChange={(e) => setReason(e.target.value)}
          error={msg(add.fieldErrors.reason?.[0])}
          className="min-w-48 flex-1"
        />
        <Button type="submit" variant="primary" pending={add.pending}>
          {t("block")}
        </Button>
      </form>
      {rows.length === 0 ? (
        <p className="text-sm text-muted">{t("noBlocked")}</p>
      ) : (
        <ul className="divide-y divide-line text-sm">
          {rows.map((r) => (
            <li key={r.id} className="flex items-center justify-between gap-3 py-2">
              <span>
                <span className="font-medium">{r.label}</span>
                {r.reason ? <span className="text-muted"> — {r.reason}</span> : null}
              </span>
              <Button
                variant="ghost"
                pending={remove.pending}
                aria-label={`${t("unblock")} ${r.label}`}
                onClick={() =>
                  remove.run(
                    { id: r.id },
                    { success: t("blockedRemoved"), onSuccess: () => router.refresh() },
                  )
                }
              >
                {t("unblock")}
              </Button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
