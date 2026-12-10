"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useLocale, useTranslations } from "next-intl";
import { useState } from "react";
import { useForm } from "react-hook-form";

import {
  Field,
  FormAlert,
  FormSuccess,
  Honeypot,
  SubmitButton,
  TextareaField,
} from "@/components/forms/field";
import { submitContact } from "@/lib/actions/forms";
import { type ContactInput, contactSchema } from "@/lib/validation/site";

type ErrorKey =
  | "nameRequired"
  | "invalidEmail"
  | "invalidPhone"
  | "messageTooShort"
  | "tooLong"
  | "invalid"
  | "rateLimited"
  | "generic";

export function ContactForm() {
  const t = useTranslations("Contact");
  const forms = useTranslations("Forms");
  const locale = useLocale();
  const [alert, setAlert] = useState<string | null>(null);
  const [sent, setSent] = useState(false);
  const form = useForm<ContactInput>({ resolver: zodResolver(contactSchema) });
  const err = (key?: string) => (key ? forms(`errors.${key as ErrorKey}`) : undefined);

  const onSubmit = form.handleSubmit(async (values) => {
    setAlert(null);
    const result = await submitContact(locale, values);
    if (!result.ok) return setAlert(err(result.error) ?? null);
    setSent(true);
    form.reset();
  });

  if (sent) return <FormSuccess message={t("sent")} />;

  return (
    <form onSubmit={onSubmit} noValidate className="relative space-y-4">
      <FormAlert message={alert} />
      <Field
        label={t("name")}
        autoComplete="name"
        error={err(form.formState.errors.name?.message)}
        {...form.register("name")}
      />
      <Field
        label={t("email")}
        type="email"
        autoComplete="email"
        dir="ltr"
        error={err(form.formState.errors.email?.message)}
        {...form.register("email")}
      />
      <Field
        label={t("phone")}
        type="tel"
        autoComplete="tel"
        dir="ltr"
        error={err(form.formState.errors.phone?.message)}
        {...form.register("phone")}
      />
      <TextareaField
        label={t("message")}
        error={err(form.formState.errors.message?.message)}
        {...form.register("message")}
      />
      <Honeypot label={t("website")} {...form.register("website")} />
      <SubmitButton pending={form.formState.isSubmitting}>{t("send")}</SubmitButton>
    </form>
  );
}
