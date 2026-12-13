import { getLocale } from "next-intl/server";

import { Link } from "@/i18n/navigation";
import { getSettings } from "@/lib/data/content";

/**
 * Site-wide announcement (§8 Settings), above the header. Hidden until the owner sets one; the
 * English site falls back to the Arabic text only when no English text exists.
 */
export async function AnnouncementBar() {
  const [settings, locale] = await Promise.all([getSettings(), getLocale()]);
  const a = settings.announcement;
  if (!a) return null;
  const text = (locale === "en" && a.textEn) || a.textAr;
  const dir = locale === "en" && a.textEn ? "ltr" : "rtl";
  const className = "underline decoration-white/50 underline-offset-4 hover:decoration-white";
  return (
    <div className="bg-cta px-4 py-2 text-center text-sm text-white">
      <p dir={dir} className="mx-auto max-w-4xl text-balance">
        {a.href ? (
          a.href.startsWith("/") ? (
            <Link href={a.href} className={className}>
              {text}
            </Link>
          ) : (
            <a href={a.href} className={className} rel="noopener">
              {text}
            </a>
          )
        ) : (
          text
        )}
      </p>
    </div>
  );
}
