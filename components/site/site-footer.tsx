import { getLocale, getTranslations } from "next-intl/server";

import { Link } from "@/i18n/navigation";
import { BRAND } from "@/lib/brand";
import { getSettings } from "@/lib/data/content";
import { formatPhone, SOCIAL_NETWORKS, whatsappUrl } from "@/lib/settings/schema";
import { FOOTER_EXPLORE, FOOTER_HELP, LEGAL_PAGES } from "@/lib/site/nav";

import { Logo } from "./logo";

const SOCIAL_LABELS: Record<(typeof SOCIAL_NETWORKS)[number], string> = {
  instagram: "Instagram",
  x: "X",
  tiktok: "TikTok",
  snapchat: "Snapchat",
  youtube: "YouTube",
  linkedin: "LinkedIn",
};

async function currentYear() {
  "use cache";
  return new Date().getFullYear();
}

function Column({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div>
      <h2 className="mb-3 text-sm font-semibold text-foreground">{title}</h2>
      <ul className="space-y-2 text-sm text-muted">{children}</ul>
    </div>
  );
}

const linkClass = "transition-colors hover:text-foreground";

export async function SiteFooter() {
  const locale = await getLocale();
  const [t, nav, settings, year] = await Promise.all([
    getTranslations("Footer"),
    getTranslations("Nav"),
    getSettings(),
    currentYear(),
  ]);
  const brand = BRAND[locale];
  const phone = settings["contact.phone"];
  const whatsapp = settings["contact.whatsapp"];
  const email = settings["contact.email"];
  const social = SOCIAL_NETWORKS.flatMap((n) =>
    settings.social?.[n] ? [{ network: n, url: settings.social[n] }] : [],
  );

  return (
    <footer aria-label={t("label")} className="mt-24 border-t border-line bg-surface/40">
      <div className="mx-auto grid max-w-6xl gap-10 px-6 py-14 sm:grid-cols-2 lg:grid-cols-5">
        <div className="lg:col-span-2">
          <Logo />
        </div>

        <Column title={t("explore")}>
          {FOOTER_EXPLORE.map((item) => (
            <li key={item.href}>
              <Link href={item.href} className={linkClass}>
                {nav(item.key)}
              </Link>
            </li>
          ))}
        </Column>

        <Column title={t("help")}>
          {FOOTER_HELP.map((item) => (
            <li key={item.href}>
              <Link href={item.href} className={linkClass}>
                {nav(item.key)}
              </Link>
            </li>
          ))}
          {LEGAL_PAGES.map((page) => (
            <li key={page}>
              <Link href={`/legal/${page}`} className={linkClass}>
                {t(page)}
              </Link>
            </li>
          ))}
        </Column>

        <Column title={t("contactTitle")}>
          {phone ? (
            <li>
              {t("phone")}:{" "}
              <a href={`tel:${phone}`} className={linkClass}>
                <bdi dir="ltr">{formatPhone(phone)}</bdi>
              </a>
            </li>
          ) : null}
          {whatsapp ? (
            <li>
              <a
                href={whatsappUrl(whatsapp)}
                target="_blank"
                rel="noopener noreferrer"
                className={linkClass}
              >
                {t("whatsapp")}
              </a>
            </li>
          ) : null}
          {email ? (
            <li>
              {t("email")}:{" "}
              <a href={`mailto:${email}`} className={linkClass}>
                <bdi dir="ltr">{email}</bdi>
              </a>
            </li>
          ) : null}
          {social.map(({ network, url }) => (
            <li key={network}>
              <a href={url} target="_blank" rel="noopener noreferrer" className={linkClass}>
                {SOCIAL_LABELS[network]}
              </a>
            </li>
          ))}
        </Column>
      </div>

      <div className="border-t border-line">
        <div className="mx-auto max-w-6xl space-y-3 px-6 py-6 text-xs leading-relaxed text-muted">
          <p>{t("disclaimer", { brand })}</p>
          <p>{t("rights", { year, brand })}</p>
        </div>
      </div>
    </footer>
  );
}
