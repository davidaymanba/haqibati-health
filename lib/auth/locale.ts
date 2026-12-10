import { type Locale, routing } from "@/i18n/routing";

/** Best-effort locale for emails sent from auth endpoints: next-intl cookie, then Accept-Language. */
export function localeFromRequest(request: Request | undefined): Locale {
  const cookie = request?.headers.get("cookie") ?? "";
  const fromCookie = /(?:^|;\s*)NEXT_LOCALE=([a-z]{2})/.exec(cookie)?.[1];
  if (fromCookie === "ar" || fromCookie === "en") return fromCookie;
  const accept = request?.headers.get("accept-language")?.toLowerCase() ?? "";
  if (accept.startsWith("en")) return "en";
  return routing.defaultLocale;
}
