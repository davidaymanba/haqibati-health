"use client";

import { useTranslations } from "next-intl";
import { useRouter } from "next/navigation";
import QRCode from "qrcode";
import { useState } from "react";

import { FormAlert, Field, SubmitButton } from "@/components/forms/field";
import { authClient } from "@/lib/auth/client";
import { authErrorKey } from "@/lib/auth/errors";
import { passwordConfirmSchema, totpSchema } from "@/lib/validation/auth";

type Step =
  | { name: "password" }
  | { name: "scan"; qrSvg: string; secret: string; backupCodes: string[] }
  | { name: "backup"; backupCodes: string[] };

/** Mandatory 2FA enrolment for staff: confirm password → scan QR → confirm code → save backup codes. */
export function TwoFactorSetup() {
  const t = useTranslations("Admin");
  const router = useRouter();
  const [step, setStep] = useState<Step>({ name: "password" });
  const [alert, setAlert] = useState<string | null>(null);
  const [fieldError, setFieldError] = useState<string | undefined>();
  const [pending, setPending] = useState(false);

  async function start(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setAlert(null);
    const parsed = passwordConfirmSchema.safeParse({
      password: new FormData(event.currentTarget).get("password"),
    });
    if (!parsed.success) return setFieldError(t("errors.passwordRequired"));
    setPending(true);
    const { data, error } = await authClient.twoFactor.enable({
      password: parsed.data.password,
      method: "totp",
    });
    setPending(false);
    if (error || !data || data.method !== "totp") {
      const key = authErrorKey(error);
      return setAlert(
        t(`errors.${key === "invalidCredentials" || key === "tooManyRequests" ? key : "generic"}`),
      );
    }
    const secret = new URL(data.totpURI).searchParams.get("secret") ?? "";
    const qrSvg = await QRCode.toString(data.totpURI, { type: "svg", margin: 1 });
    setFieldError(undefined);
    setStep({ name: "scan", qrSvg, secret, backupCodes: data.backupCodes });
  }

  async function confirm(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (step.name !== "scan") return;
    setAlert(null);
    const parsed = totpSchema.safeParse({
      code: new FormData(event.currentTarget).get("code"),
      trustDevice: false,
    });
    if (!parsed.success) return setFieldError(t("errors.codeFormat"));
    setPending(true);
    const { error } = await authClient.twoFactor.verifyTotp({ code: parsed.data.code });
    setPending(false);
    if (error) return setAlert(t("errors.invalidCode"));
    setStep({ name: "backup", backupCodes: step.backupCodes });
  }

  if (step.name === "password") {
    return (
      <form onSubmit={start} noValidate className="space-y-4">
        <FormAlert message={alert} />
        <p className="text-sm text-muted">{t("setupIntro")}</p>
        <Field
          name="password"
          type="password"
          label={t("password")}
          autoComplete="current-password"
          dir="ltr"
          error={fieldError}
        />
        <SubmitButton pending={pending}>{t("setupStart")}</SubmitButton>
      </form>
    );
  }

  if (step.name === "scan") {
    return (
      <form onSubmit={confirm} noValidate className="space-y-4">
        <FormAlert message={alert} />
        <p className="text-sm text-muted">
          {t.rich("setupScan", { ltr: (chunks) => <bdi dir="ltr">{chunks}</bdi> })}
        </p>
        <div
          className="mx-auto w-48 rounded-lg bg-white p-2"
          role="img"
          aria-label={t("qrLabel")}
          // Generated locally by the qrcode library from the TOTP URI; not user input.
          dangerouslySetInnerHTML={{ __html: step.qrSvg }}
        />
        <p className="text-sm text-muted">{t("setupManual")}</p>
        <code
          dir="ltr"
          className="block rounded-md bg-surface-2 p-2 text-center font-mono text-sm break-all select-all"
        >
          {step.secret}
        </code>
        <Field
          name="code"
          label={t("code")}
          inputMode="numeric"
          autoComplete="one-time-code"
          dir="ltr"
          className="font-mono tracking-widest"
          error={fieldError}
        />
        <SubmitButton pending={pending}>{t("setupConfirm")}</SubmitButton>
      </form>
    );
  }

  return (
    <div className="space-y-4">
      <h2 className="text-lg font-semibold">{t("backupCodesTitle")}</h2>
      <p className="text-sm text-muted">{t("backupCodesHint")}</p>
      <ul
        dir="ltr"
        className="grid grid-cols-2 gap-2 rounded-md bg-surface-2 p-3 font-mono text-sm"
      >
        {step.backupCodes.map((code) => (
          <li key={code} className="select-all">
            {code}
          </li>
        ))}
      </ul>
      <button
        type="button"
        onClick={() => {
          router.push("/admin");
          router.refresh();
        }}
        className="w-full rounded-md bg-pulse-red px-4 py-2.5 font-medium text-white hover:bg-pulse-deep"
      >
        {t("backupCodesDone")}
      </button>
    </div>
  );
}
