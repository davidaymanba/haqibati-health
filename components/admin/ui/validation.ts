"use client";

import { useTranslations } from "next-intl";

/** Schema messages that have a translation under Admin.validation; anything else is "invalid". */
const KNOWN = new Set([
  "required",
  "tooLong",
  "slug",
  "price",
  "url",
  "richText",
  "number",
  "saleBelowRegular",
  "freeIsZero",
  "taken",
  "email",
  "date",
  "range",
  "path",
  "consent",
  "time",
  "rangeTooShort",
  "overlap",
  "httpsUrl",
  "code",
  "percent",
  "dateOrder",
  "codeLocked",
  "reservedPath",
  "target",
  "self",
  "loop",
  "tooMany",
  "options",
  "correct",
  "alreadyStaff",
  "phone",
]);

export function useValidationMessage() {
  const t = useTranslations("Admin.validation");
  return (message: string | undefined): string | undefined => {
    if (!message) return undefined;
    return KNOWN.has(message) ? t(message as "required") : t("invalid");
  };
}
