"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { useForm } from "react-hook-form";

import { FormAlert, Field, SubmitButton } from "@/components/forms/field";
import { Link, useRouter } from "@/i18n/navigation";
import { authClient } from "@/lib/auth/client";
import { authErrorKey } from "@/lib/auth/errors";
import { type SignUpInput, signUpSchema } from "@/lib/validation/auth";

type ErrorKey =
  | "invalidEmail"
  | "passwordTooShort"
  | "nameRequired"
  | "generic"
  | "tooManyRequests"
  | "emailTaken"
  | "invalidCredentials";

export function SignUpForm() {
  const t = useTranslations("Auth");
  const router = useRouter();
  const [alert, setAlert] = useState<string | null>(null);
  const form = useForm<SignUpInput>({ resolver: zodResolver(signUpSchema) });
  const err = (key?: string) => (key ? t(`errors.${key as ErrorKey}`) : undefined);

  const onSubmit = form.handleSubmit(async (values) => {
    setAlert(null);
    const { error } = await authClient.signUp.email(values);
    if (error) {
      const key = authErrorKey(error);
      return setAlert(err(key === "invalidCode" ? "generic" : key) ?? null);
    }
    router.push("/account");
    router.refresh();
  });

  return (
    <form onSubmit={onSubmit} noValidate className="space-y-4">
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
        label={t("password")}
        type="password"
        autoComplete="new-password"
        dir="ltr"
        error={err(form.formState.errors.password?.message)}
        {...form.register("password")}
      />
      <SubmitButton pending={form.formState.isSubmitting}>{t("createAccount")}</SubmitButton>
      <p className="text-sm text-muted">
        {t("haveAccount")}{" "}
        <Link href="/auth/sign-in" className="text-foreground underline underline-offset-4">
          {t("signInLink")}
        </Link>
      </p>
    </form>
  );
}
