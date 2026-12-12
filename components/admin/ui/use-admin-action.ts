"use client";

import { useTranslations } from "next-intl";
import { useState, useTransition } from "react";

import type { ActionResult, AdminErrorCode } from "@/lib/admin/action";

import { useToast } from "./toast";

/**
 * Runs an adminAction from a client component: pending state, field errors, and a toast with the
 * translated result. `success` is the toast text on success (omit for silent saves).
 */
export function useAdminAction<I, R>(action: (input: I) => Promise<ActionResult<R>>) {
  const t = useTranslations("Admin");
  const toast = useToast();
  const [pending, startTransition] = useTransition();
  const [fieldErrors, setFieldErrors] = useState<Record<string, string[]>>({});
  const [error, setError] = useState<AdminErrorCode | null>(null);

  function run(
    input: I,
    options: { success?: string; onSuccess?: (data: R) => void } = {},
  ): Promise<ActionResult<R>> {
    return new Promise((resolve) => {
      startTransition(async () => {
        let result: ActionResult<R>;
        try {
          result = await action(input);
        } catch {
          result = { ok: false, error: "generic" };
        }
        if (result.ok) {
          setFieldErrors({});
          setError(null);
          if (options.success) toast("success", options.success);
          options.onSuccess?.(result.data);
        } else {
          setFieldErrors(result.fieldErrors ?? {});
          setError(result.error);
          toast("error", t(`errors.${result.error}`));
        }
        resolve(result);
      });
    });
  }

  return { run, pending, fieldErrors, error };
}
