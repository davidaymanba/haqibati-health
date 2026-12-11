"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useLocale, useTranslations } from "next-intl";
import { useState, useTransition } from "react";
import { useForm } from "react-hook-form";

import { Field, FormAlert, Honeypot, SubmitButton } from "@/components/forms/field";
import { Link, useRouter } from "@/i18n/navigation";
import { checkoutCart, previewCoupon } from "@/lib/actions/checkout";
import { type CheckoutInput, checkoutSchema } from "@/lib/validation/commerce";

type FieldError = "nameRequired" | "invalidEmail" | "invalidPhone" | "invalidCoupon" | "tooLong";
type ActionError =
  | "invalid"
  | "rateLimited"
  | "generic"
  | "empty"
  | "invalidCoupon"
  | "inactive"
  | "notStarted"
  | "expired"
  | "exhausted"
  | "minTotal"
  | "notApplicable"
  | "paymentsUnavailable"
  | "paymentStart";

export function CheckoutForm({
  defaults,
  emailLocked,
  free,
}: {
  defaults: { name: string; email: string };
  emailLocked: boolean;
  free: boolean;
}) {
  const t = useTranslations("Checkout");
  const forms = useTranslations("Forms");
  const locale = useLocale();
  const router = useRouter();
  const [alert, setAlert] = useState<string | null>(null);
  const [signInEmail, setSignInEmail] = useState<string | null>(null);
  const [couponNote, setCouponNote] = useState<string | null>(null);
  const [checking, startChecking] = useTransition();
  const [leaving, setLeaving] = useState(false);
  const form = useForm<CheckoutInput>({
    resolver: zodResolver(checkoutSchema),
    defaultValues: { ...defaults, phone: "", coupon: "" },
  });
  const fieldErr = (key?: string) => (key ? forms(`errors.${key as FieldError}`) : undefined);
  const actionErr = (key: ActionError) => t(`errors.${key}`);

  const applyCoupon = () =>
    startChecking(async () => {
      const code = form.getValues("coupon");
      if (!code) return setCouponNote(null);
      const result = await previewCoupon(locale, code);
      setCouponNote(
        result.ok
          ? t("couponApplied", { discount: result.discount, total: result.total })
          : actionErr(result.error),
      );
    });

  const onSubmit = form.handleSubmit(async (values) => {
    setAlert(null);
    setSignInEmail(null);
    const result = await checkoutCart(locale, values);
    if (!result.ok) {
      if (result.error === "signInRequired") return setSignInEmail(values.email);
      return setAlert(actionErr(result.error));
    }
    setLeaving(true);
    if (result.external) window.location.assign(result.redirect);
    else router.push(result.redirect);
  });

  return (
    <form onSubmit={onSubmit} noValidate className="relative space-y-4">
      <FormAlert message={alert} />
      {signInEmail ? (
        <div role="alert" className="space-y-3 rounded-xl border border-line bg-surface p-4">
          <p>{t("signInRequired", { email: signInEmail })}</p>
          <Link
            href={`/auth/sign-in?next=/checkout&email=${encodeURIComponent(signInEmail)}`}
            className="inline-block rounded-md bg-cta px-4 py-2 font-medium text-white hover:bg-pulse-deep"
          >
            {t("signIn")}
          </Link>
        </div>
      ) : null}
      <Field
        label={t("name")}
        autoComplete="name"
        error={fieldErr(form.formState.errors.name?.message)}
        {...form.register("name")}
      />
      <Field
        label={t("email")}
        type="email"
        autoComplete="email"
        dir="ltr"
        readOnly={emailLocked}
        error={fieldErr(form.formState.errors.email?.message)}
        {...form.register("email")}
      />
      <Field
        label={t("phone")}
        type="tel"
        autoComplete="tel"
        dir="ltr"
        placeholder="05XXXXXXXX"
        error={fieldErr(form.formState.errors.phone?.message)}
        {...form.register("phone")}
      />
      {free ? null : (
        <div className="space-y-2">
          <div className="flex items-end gap-2">
            <div className="flex-1">
              <Field
                label={t("coupon")}
                autoComplete="off"
                dir="ltr"
                error={fieldErr(form.formState.errors.coupon?.message)}
                {...form.register("coupon")}
              />
            </div>
            <button
              type="button"
              onClick={applyCoupon}
              disabled={checking}
              className="mb-px rounded-md border border-line px-4 py-2.5 hover:bg-surface disabled:opacity-60"
            >
              {t("applyCoupon")}
            </button>
          </div>
          <p aria-live="polite" className="min-h-6 text-sm text-muted">
            {couponNote}
          </p>
        </div>
      )}
      <Honeypot label={t("website")} {...form.register("website")} />
      <p className="text-sm text-muted">{free ? t("freeNote") : t("payNote")}</p>
      <SubmitButton pending={form.formState.isSubmitting || leaving}>
        {free ? t("getFree") : t("pay")}
      </SubmitButton>
    </form>
  );
}
