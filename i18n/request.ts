import { hasLocale } from "next-intl";
import { getRequestConfig } from "next-intl/server";
import { notFound } from "next/navigation";
import * as rootParams from "next/root-params";

import { formats } from "./formats";
import { routing } from "./routing";

export default getRequestConfig(async ({ locale }) => {
  if (!locale) {
    const paramValue = await rootParams.locale();
    if (paramValue === undefined) {
      // Routes outside app/[locale] (the Arabic-only /admin) have no locale segment.
      locale = routing.defaultLocale;
    } else if (hasLocale(routing.locales, paramValue)) {
      locale = paramValue;
    } else {
      notFound();
    }
  }

  return {
    locale,
    timeZone: "Asia/Riyadh",
    formats,
    messages: (await import(`../messages/${locale}.json`)).default,
  };
});
