"use client";

import { useTranslations } from "next-intl";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";

import { acceptInviteAction } from "@/lib/actions/invite";

import { TextField } from "./ui/fields";
import { Button } from "./ui/primitives";

const FIELD_ERRORS = new Set(["required", "tooLong", "passwordTooShort", "passwordMismatch"]);

/** Sets the invited person's name and password. 2FA enrolment follows at first sign-in. */
export function InviteForm({ token, email }: { token: string; email: string }) {
  const t = useTranslations("Admin.invite");
  const router = useRouter();
  const [pending, start] = useTransition();
  const [values, setValues] = useState({ name: "", password: "", confirm: "" });
  const [errors, setErrors] = useState<Record<string, string[]>>({});
  const [alert, setAlert] = useState<string | null>(null);
  const err = (k: string) => {
    const m = errors[k]?.[0];
    return m
      ? FIELD_ERRORS.has(m)
        ? t(`errors.${m as "required"}`)
        : t("errors.invalid")
      : undefined;
  };
  return (
    <form
      className="space-y-4"
      onSubmit={(e) => {
        e.preventDefault();
        setAlert(null);
        start(async () => {
          const result = await acceptInviteAction({ token, ...values });
          if (result.ok) return router.push("/admin/login?error=invited");
          setErrors(result.fieldErrors ?? {});
          setAlert(t(`errors.${result.error}`));
        });
      }}
    >
      <TextField label={t("email")} value={email} readOnly dir="ltr" />
      <TextField
        label={t("name")}
        required
        autoComplete="name"
        value={values.name}
        onChange={(e) => setValues({ ...values, name: e.target.value })}
        error={err("name")}
      />
      <TextField
        label={t("password")}
        type="password"
        required
        minLength={10}
        autoComplete="new-password"
        dir="ltr"
        value={values.password}
        onChange={(e) => setValues({ ...values, password: e.target.value })}
        error={err("password")}
        hint={t("passwordHint")}
      />
      <TextField
        label={t("confirm")}
        type="password"
        required
        autoComplete="new-password"
        dir="ltr"
        value={values.confirm}
        onChange={(e) => setValues({ ...values, confirm: e.target.value })}
        error={err("confirm")}
      />
      {alert ? (
        <p role="alert" className="text-sm text-pulse-red">
          {alert}
        </p>
      ) : null}
      <Button type="submit" variant="primary" className="w-full" pending={pending}>
        {t("submit")}
      </Button>
    </form>
  );
}
