"use client";

import { Pencil, Plus, Trash2 } from "lucide-react";
import { useTranslations } from "next-intl";
import { useRouter } from "next/navigation";
import { useState } from "react";

import {
  deleteCouponAction,
  saveCouponAction,
  setCouponActiveAction,
} from "@/lib/actions/admin/marketing";
import type { CouponInput } from "@/lib/validation/admin/marketing";

import { Dialog } from "../ui/dialog";
import { CheckboxField, SelectField, TextField } from "../ui/fields";
import { Button } from "../ui/primitives";
import { useAdminAction } from "../ui/use-admin-action";
import { useValidationMessage } from "../ui/validation";
import { useDirtyValue } from "../ui/unsaved";

export type CouponFormValues = Omit<CouponInput, "minTotal"> & { minTotal: string };
export type ProductOption = { id: string; title: string; archived: boolean };

const EMPTY: CouponFormValues = {
  code: "",
  type: "percent",
  value: "",
  minTotal: "",
  maxUses: "",
  startsOn: "",
  endsOn: "",
  productScope: [],
  isActive: true,
};

function CouponForm({
  initial,
  products,
  usedCount,
  onDone,
}: {
  initial: CouponFormValues;
  products: ProductOption[];
  usedCount: number;
  onDone: () => void;
}) {
  const t = useTranslations("Admin.coupons");
  const msg = useValidationMessage();
  const save = useAdminAction(saveCouponAction);
  const [v, setV] = useState(initial);
  useDirtyValue(v); // closing the dialog asks before discarding
  const [scoped, setScoped] = useState(initial.productScope.length > 0);
  const set = <K extends keyof CouponFormValues>(key: K, value: CouponFormValues[K]) =>
    setV((old) => ({ ...old, [key]: value }));
  const err = (key: string) => msg(save.fieldErrors[key]?.[0]);

  return (
    <form
      className="space-y-4"
      onSubmit={(e) => {
        e.preventDefault();
        void save.run(
          { ...v, productScope: scoped ? v.productScope : [] },
          { success: t("saved"), onSuccess: onDone },
        );
      }}
    >
      <div className="grid gap-4 sm:grid-cols-2">
        <TextField
          label={t("code")}
          dir="ltr"
          required
          autoCapitalize="characters"
          value={v.code}
          onChange={(e) => set("code", e.target.value.toUpperCase())}
          error={err("code")}
          hint={usedCount > 0 ? t("codeLockedHint") : t("codeHint")}
          readOnly={usedCount > 0 && Boolean(initial.id)}
        />
        <SelectField
          label={t("type")}
          value={v.type}
          onChange={(e) => set("type", e.target.value as "percent" | "fixed")}
          options={[
            { value: "percent", label: t("types.percent") },
            { value: "fixed", label: t("types.fixed") },
          ]}
        />
        <TextField
          label={v.type === "percent" ? t("percentValue") : t("amountValue")}
          inputMode="decimal"
          dir="ltr"
          required
          value={v.value}
          onChange={(e) => set("value", e.target.value)}
          error={err("value")}
        />
        <TextField
          label={t("minTotal")}
          inputMode="decimal"
          dir="ltr"
          value={v.minTotal}
          onChange={(e) => set("minTotal", e.target.value)}
          error={err("minTotal")}
          hint={t("optional")}
        />
        <TextField
          label={t("maxUses")}
          inputMode="numeric"
          dir="ltr"
          value={v.maxUses}
          onChange={(e) => set("maxUses", e.target.value)}
          error={err("maxUses")}
          hint={t("maxUsesHint")}
        />
        <div className="grid grid-cols-2 gap-3">
          <TextField
            label={t("startsOn")}
            type="date"
            dir="ltr"
            value={v.startsOn}
            onChange={(e) => set("startsOn", e.target.value)}
            error={err("startsOn")}
          />
          <TextField
            label={t("endsOn")}
            type="date"
            dir="ltr"
            value={v.endsOn}
            onChange={(e) => set("endsOn", e.target.value)}
            error={err("endsOn")}
          />
        </div>
      </div>
      <fieldset className="space-y-2">
        <legend className="text-sm font-medium">{t("scope")}</legend>
        <div className="flex gap-4 text-sm">
          <label className="flex items-center gap-2">
            <input
              type="radio"
              name="scope"
              checked={!scoped}
              onChange={() => setScoped(false)}
              className="accent-[var(--vital-green)]"
            />
            {t("scopeAll")}
          </label>
          <label className="flex items-center gap-2">
            <input
              type="radio"
              name="scope"
              checked={scoped}
              onChange={() => setScoped(true)}
              className="accent-[var(--vital-green)]"
            />
            {t("scopeSome")}
          </label>
        </div>
        {scoped ? (
          <ul className="max-h-48 space-y-1 overflow-y-auto rounded-md border border-line p-2">
            {products.map((p) => (
              <li key={p.id}>
                <CheckboxField
                  label={p.archived ? `${p.title} (${t("archived")})` : p.title}
                  checked={v.productScope.includes(p.id)}
                  onChange={(e) =>
                    set(
                      "productScope",
                      e.target.checked
                        ? [...v.productScope, p.id]
                        : v.productScope.filter((id) => id !== p.id),
                    )
                  }
                />
              </li>
            ))}
          </ul>
        ) : null}
      </fieldset>
      <CheckboxField
        label={t("active")}
        checked={v.isActive}
        onChange={(e) => set("isActive", e.target.checked)}
      />
      <Button type="submit" variant="primary" pending={save.pending}>
        {t("save")}
      </Button>
    </form>
  );
}

export function NewCouponButton({
  products,
  initialOpen,
}: {
  products: ProductOption[];
  initialOpen: boolean;
}) {
  const t = useTranslations("Admin.coupons");
  const router = useRouter();
  const [open, setOpen] = useState(initialOpen);
  // ?new=1 (palette action) can arrive while this page is already mounted: open on each arrival.
  const [seenNew, setSeenNew] = useState(initialOpen);
  if (initialOpen !== seenNew) {
    setSeenNew(initialOpen);
    if (initialOpen) setOpen(true);
  }
  const close = () => {
    setOpen(false);
    if (initialOpen) router.replace("/admin/coupons");
  };
  return (
    <>
      <Button variant="primary" onClick={() => setOpen(true)}>
        <Plus aria-hidden className="size-4" />
        {t("new")}
      </Button>
      <Dialog open={open} onClose={close} title={t("new")} wide>
        {open ? (
          <CouponForm
            initial={EMPTY}
            products={products}
            usedCount={0}
            onDone={() => {
              close();
              router.refresh();
            }}
          />
        ) : null}
      </Dialog>
    </>
  );
}

export function CouponRowActions({
  coupon,
  products,
  usedCount,
}: {
  coupon: CouponFormValues & { id: string };
  products: ProductOption[];
  usedCount: number;
}) {
  const t = useTranslations("Admin.coupons");
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const toggle = useAdminAction(setCouponActiveAction);
  const remove = useAdminAction(deleteCouponAction);
  const [active, setActive] = useState(coupon.isActive);
  return (
    <div className="flex items-center justify-end gap-1">
      <label className="me-2 flex items-center gap-1.5 text-xs">
        <input
          type="checkbox"
          checked={active}
          disabled={toggle.pending}
          className="size-4 accent-[var(--vital-green)]"
          onChange={(e) => {
            const next = e.target.checked;
            setActive(next);
            void toggle
              .run({ id: coupon.id, isActive: next }, { onSuccess: () => router.refresh() })
              .then((r) => {
                if (!r.ok) setActive(!next);
              });
          }}
        />
        {t("active")}
        <span className="sr-only"> {coupon.code}</span>
      </label>
      <Button
        variant="ghost"
        className="px-2"
        aria-label={`${t("edit")} ${coupon.code}`}
        onClick={() => setOpen(true)}
      >
        <Pencil aria-hidden className="size-4" />
      </Button>
      {usedCount === 0 ? (
        <Button
          variant="ghost"
          className="px-2 text-pulse-red"
          pending={remove.pending}
          aria-label={`${t("delete")} ${coupon.code}`}
          onClick={() => {
            if (!window.confirm(t("deleteConfirm", { code: coupon.code }))) return;
            void remove.run(
              { id: coupon.id },
              { success: t("deleted"), onSuccess: () => router.refresh() },
            );
          }}
        >
          <Trash2 aria-hidden className="size-4" />
        </Button>
      ) : null}
      <Dialog open={open} onClose={() => setOpen(false)} title={coupon.code} wide>
        {open ? (
          <CouponForm
            initial={coupon}
            products={products}
            usedCount={usedCount}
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
