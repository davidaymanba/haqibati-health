"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useTranslations } from "next-intl";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { useForm } from "react-hook-form";

import { FormAlert, Field, SubmitButton } from "@/components/forms/field";
import { authClient } from "@/lib/auth/client";
import { authErrorKey } from "@/lib/auth/errors";
import { type SignInInput, signInSchema } from "@/lib/validation/auth";

type ErrorKey =
  | "invalidEmail"
  | "passwordRequired"
  | "invalidCredentials"
  | "generic"
  | "tooManyRequests"
  | "invalidCode"
  | "forbidden"
  | "expired"
  | "codeFormat"
  | "invited";

export function AdminLoginForm({ notice }: { notice?: "forbidden" | "expired" | "invited" }) {
  const t = useTranslations("Admin");
  const router = useRouter();
  const [alert, setAlert] = useState<string | null>(notice ? t(`errors.${notice}`) : null);
  const form = useForm<SignInInput>({ resolver: zodResolver(signInSchema) });
  const err = (key?: string) => (key ? t(`errors.${key as ErrorKey}`) : undefined);

  const onSubmit = form.handleSubmit(async (values) => {
    setAlert(null);
    const { data, error } = await authClient.signIn.email(values);
    if (error) {
      const key = authErrorKey(error);
      return setAlert(err(key === "emailTaken" ? "generic" : key) ?? null);
    }
    // With 2FA enabled, sign-in stops halfway and asks for the second factor.
    const needs2fa = Boolean(data && "twoFactorRedirect" in data && data.twoFactorRedirect);
    router.push(needs2fa ? "/admin/2fa" : "/admin");
    router.refresh();
  });

  return (
    <form onSubmit={onSubmit} noValidate className="space-y-4">
      <FormAlert message={alert} />
      <Field
        label={t("email")}
        type="email"
        autoComplete="username"
        dir="ltr"
        error={err(form.formState.errors.email?.message)}
        {...form.register("email")}
      />
      <Field
        label={t("password")}
        type="password"
        autoComplete="current-password"
        dir="ltr"
        error={err(form.formState.errors.password?.message)}
        {...form.register("password")}
      />
      <SubmitButton pending={form.formState.isSubmitting}>{t("signIn")}</SubmitButton>
    </form>
  );
}
