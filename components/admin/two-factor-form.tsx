"use client";

import { useTranslations } from "next-intl";
import { useRouter } from "next/navigation";
import { useState } from "react";

import { FormAlert, Field, SubmitButton } from "@/components/forms/field";
import { authClient } from "@/lib/auth/client";
import { authErrorKey } from "@/lib/auth/errors";
import { backupCodeSchema, totpSchema } from "@/lib/validation/auth";

/** Second sign-in step: TOTP code, or a one-time backup code. */
export function TwoFactorForm() {
  const t = useTranslations("Admin");
  const router = useRouter();
  const [mode, setMode] = useState<"totp" | "backup">("totp");
  const [alert, setAlert] = useState<string | null>(null);
  const [fieldError, setFieldError] = useState<string | undefined>();
  const [pending, setPending] = useState(false);

  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setAlert(null);
    setFieldError(undefined);
    const form = new FormData(event.currentTarget);
    const code = String(form.get("code") ?? "");
    const trustDevice = form.get("trustDevice") === "on";

    const parsed =
      mode === "totp"
        ? totpSchema.safeParse({ code, trustDevice })
        : backupCodeSchema.safeParse({ code });
    if (!parsed.success) {
      const key = parsed.error.issues[0]?.message === "codeFormat" ? "codeFormat" : "invalidCode";
      return setFieldError(t(`errors.${key}`));
    }

    setPending(true);
    const { error } =
      mode === "totp"
        ? await authClient.twoFactor.verifyTotp({ code: parsed.data.code, trustDevice })
        : await authClient.twoFactor.verifyBackupCode({ code: parsed.data.code });
    setPending(false);
    if (error) {
      const key = authErrorKey(error);
      return setAlert(t(`errors.${key === "tooManyRequests" ? "tooManyRequests" : "invalidCode"}`));
    }
    router.push("/admin");
    router.refresh();
  }

  return (
    <form onSubmit={onSubmit} noValidate className="space-y-4">
      <FormAlert message={alert} />
      <p className="text-sm text-muted">{t("twoFactorHint")}</p>
      <Field
        key={mode}
        name="code"
        label={mode === "totp" ? t("code") : t("backupCode")}
        inputMode={mode === "totp" ? "numeric" : "text"}
        autoComplete="one-time-code"
        dir="ltr"
        className="font-mono tracking-widest"
        error={fieldError}
        autoFocus
      />
      {mode === "totp" ? (
        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" name="trustDevice" className="size-4 accent-vital-green" />
          {t("trustDevice")}
        </label>
      ) : null}
      <SubmitButton pending={pending}>{t("verify")}</SubmitButton>
      <button
        type="button"
        onClick={() => setMode(mode === "totp" ? "backup" : "totp")}
        className="text-sm text-muted underline underline-offset-4 hover:text-foreground"
      >
        {mode === "totp" ? t("useBackupCode") : t("useTotp")}
      </button>
    </form>
  );
}
