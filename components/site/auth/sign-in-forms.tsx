"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useLocale, useTranslations } from "next-intl";
import { useSearchParams } from "next/navigation";
import { useState } from "react";
import { useForm } from "react-hook-form";

import { FormAlert, Field, SubmitButton } from "@/components/forms/field";
import { Link, useRouter } from "@/i18n/navigation";
import { authClient } from "@/lib/auth/client";
import { authErrorKey } from "@/lib/auth/errors";
import {
  type MagicLinkInput,
  magicLinkSchema,
  safeNextPath,
  type SignInInput,
  signInSchema,
} from "@/lib/validation/auth";

type ErrorKey =
  | "invalidEmail"
  | "passwordRequired"
  | "invalidCredentials"
  | "generic"
  | "tooManyRequests"
  | "emailTaken"
  | "passwordTooShort"
  | "nameRequired";

export function SignInForms() {
  const t = useTranslations("Auth");
  const locale = useLocale();
  const router = useRouter();
  const params = useSearchParams();
  // Checkout sends customers here with ?next=/checkout&email=… (existing account, §7.1).
  const next = safeNextPath(params.get("next"));
  const prefill = params.get("email") ?? "";
  const [alert, setAlert] = useState<string | null>(null);

  const magic = useForm<MagicLinkInput>({
    resolver: zodResolver(magicLinkSchema),
    defaultValues: { email: prefill },
  });
  const password = useForm<SignInInput>({ resolver: zodResolver(signInSchema) });

  const err = (key?: string) => (key ? t(`errors.${key as ErrorKey}`) : undefined);

  const onMagic = magic.handleSubmit(async ({ email }) => {
    setAlert(null);
    const { error } = await authClient.signIn.magicLink({
      email,
      callbackURL: `/${locale}${next}`,
      metadata: { locale },
    });
    if (error) return setAlert(err(authErrorKey(error)) ?? null);
    router.push("/auth/check-email");
  });

  const onPassword = password.handleSubmit(async ({ email, password: pw }) => {
    setAlert(null);
    const { error } = await authClient.signIn.email({ email, password: pw });
    if (error) {
      const key = authErrorKey(error);
      return setAlert(err(key === "invalidCode" ? "generic" : key) ?? null);
    }
    router.push(next);
    router.refresh();
  });

  return (
    <div className="space-y-10">
      <FormAlert message={alert} />

      <form onSubmit={onMagic} noValidate className="space-y-4">
        <p className="text-muted">{t("magicLinkHint")}</p>
        <Field
          label={t("email")}
          type="email"
          autoComplete="email"
          dir="ltr"
          error={err(magic.formState.errors.email?.message)}
          {...magic.register("email")}
        />
        <SubmitButton pending={magic.formState.isSubmitting}>{t("sendMagicLink")}</SubmitButton>
      </form>

      <form onSubmit={onPassword} noValidate className="space-y-4 border-t border-line pt-8">
        <h2 className="text-lg font-semibold">{t("orWithPassword")}</h2>
        <Field
          label={t("email")}
          type="email"
          autoComplete="email"
          dir="ltr"
          error={err(password.formState.errors.email?.message)}
          {...password.register("email")}
        />
        <Field
          label={t("password")}
          type="password"
          autoComplete="current-password"
          dir="ltr"
          error={err(password.formState.errors.password?.message)}
          {...password.register("password")}
        />
        <SubmitButton variant="secondary" pending={password.formState.isSubmitting}>
          {t("signIn")}
        </SubmitButton>
      </form>

      <p className="text-sm text-muted">
        {t("noAccount")}{" "}
        <Link href="/auth/sign-up" className="text-foreground underline underline-offset-4">
          {t("signUpLink")}
        </Link>
      </p>
    </div>
  );
}
