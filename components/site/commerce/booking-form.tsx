"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useLocale, useTranslations } from "next-intl";
import { useState } from "react";
import { useForm } from "react-hook-form";

import { Field, FormAlert, Honeypot, SubmitButton, TextareaField } from "@/components/forms/field";
import { Link, useRouter } from "@/i18n/navigation";
import { bookConsultation } from "@/lib/actions/booking";
import { type BookingInput, bookingSchema } from "@/lib/validation/commerce";

export type BookingDay = { day: string; label: string; slots: { iso: string; label: string }[] };

type FieldError =
  "nameRequired" | "invalidEmail" | "invalidPhone" | "invalidCoupon" | "tooLong" | "topicRequired";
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
  | "paymentStart"
  | "unavailable";

/** Pick a day, then a time (Riyadh), then pay (§7.5). Times are pre-formatted on the server. */
export function BookingForm({
  days,
  defaults,
  emailLocked,
}: {
  days: BookingDay[];
  defaults: { name: string; email: string };
  emailLocked: boolean;
}) {
  const t = useTranslations("Booking");
  const checkout = useTranslations("Checkout");
  const forms = useTranslations("Forms");
  const locale = useLocale();
  const router = useRouter();
  const [day, setDay] = useState(days[0]?.day ?? "");
  const [slot, setSlot] = useState<string | null>(null);
  const [alert, setAlert] = useState<string | null>(null);
  const [signInEmail, setSignInEmail] = useState<string | null>(null);
  const [leaving, setLeaving] = useState(false);
  const form = useForm<BookingInput>({
    resolver: zodResolver(bookingSchema),
    defaultValues: { ...defaults, phone: "", coupon: "", topic: "", notes: "" },
  });
  const fieldErr = (key?: string) => (key ? forms(`errors.${key as FieldError}`) : undefined);
  const current = days.find((d) => d.day === day);

  const onSubmit = form.handleSubmit(async (values) => {
    setAlert(null);
    setSignInEmail(null);
    if (!slot) return setAlert(t("pickTime"));
    const result = await bookConsultation(locale, { ...values, startsAt: slot });
    if (!result.ok) {
      if (result.error === "signInRequired") return setSignInEmail(values.email);
      if (result.error === "unavailable") {
        setSlot(null);
        router.refresh(); // reload the free times
        return setAlert(t("unavailable"));
      }
      return setAlert(checkout(`errors.${result.error as Exclude<ActionError, "unavailable">}`));
    }
    setLeaving(true);
    if (result.external) window.location.assign(result.redirect);
    else router.push(result.redirect);
  });

  if (days.length === 0) return <p className="text-muted">{t("noSlots")}</p>;

  return (
    <form onSubmit={onSubmit} noValidate className="space-y-8">
      <fieldset className="min-w-0 space-y-3">
        <legend className="mb-3 font-semibold">{t("day")}</legend>
        <div className="flex gap-2 overflow-x-auto pb-2">
          {days.map((d) => (
            <button
              key={d.day}
              type="button"
              aria-pressed={d.day === day}
              onClick={() => {
                setDay(d.day);
                setSlot(null);
              }}
              className={`shrink-0 rounded-md border px-3 py-2 text-sm transition-colors ${
                d.day === day
                  ? "border-vital-green bg-surface text-foreground"
                  : "border-line text-muted hover:text-foreground"
              }`}
            >
              {d.label}
            </button>
          ))}
        </div>
      </fieldset>

      <fieldset>
        <legend className="mb-3 font-semibold">{t("time")}</legend>
        <div className="flex flex-wrap gap-2">
          {current?.slots.map((s) => (
            <label
              key={s.iso}
              className={`cursor-pointer rounded-md border px-4 py-2 has-focus-visible:outline-2 ${
                slot === s.iso ? "border-vital-green bg-surface" : "border-line hover:bg-surface"
              }`}
            >
              <input
                type="radio"
                name="slot"
                value={s.iso}
                checked={slot === s.iso}
                onChange={() => setSlot(s.iso)}
                className="sr-only"
              />
              {s.label}
            </label>
          ))}
        </div>
        <p className="mt-3 text-sm text-muted">{t("timeZoneNote")}</p>
      </fieldset>

      <div className="relative space-y-4">
        <FormAlert message={alert} />
        {signInEmail ? (
          <div role="alert" className="space-y-3 rounded-xl border border-line bg-surface p-4">
            <p>{checkout("signInRequired", { email: signInEmail })}</p>
            <Link
              href={`/auth/sign-in?next=/consultation&email=${encodeURIComponent(signInEmail)}`}
              className="inline-block rounded-md bg-cta px-4 py-2 font-medium text-white hover:bg-pulse-deep"
            >
              {checkout("signIn")}
            </Link>
          </div>
        ) : null}
        <Field
          label={checkout("name")}
          autoComplete="name"
          error={fieldErr(form.formState.errors.name?.message)}
          {...form.register("name")}
        />
        <Field
          label={checkout("email")}
          type="email"
          autoComplete="email"
          dir="ltr"
          readOnly={emailLocked}
          error={fieldErr(form.formState.errors.email?.message)}
          {...form.register("email")}
        />
        <Field
          label={checkout("phone")}
          type="tel"
          autoComplete="tel"
          dir="ltr"
          placeholder="05XXXXXXXX"
          error={fieldErr(form.formState.errors.phone?.message)}
          {...form.register("phone")}
        />
        <Field
          label={t("topic")}
          error={fieldErr(form.formState.errors.topic?.message)}
          {...form.register("topic")}
        />
        <TextareaField
          label={t("notes")}
          error={fieldErr(form.formState.errors.notes?.message)}
          {...form.register("notes")}
        />
        <Field
          label={checkout("coupon")}
          autoComplete="off"
          dir="ltr"
          error={fieldErr(form.formState.errors.coupon?.message)}
          {...form.register("coupon")}
        />
        <Honeypot label={checkout("website")} {...form.register("website")} />
        <p className="text-sm text-muted">{t("holdNote")}</p>
        <SubmitButton pending={form.formState.isSubmitting || leaving}>{t("submit")}</SubmitButton>
      </div>
    </form>
  );
}
