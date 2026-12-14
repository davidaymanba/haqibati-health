import { getTranslations } from "next-intl/server";

import { NotFoundView, PRIMARY_LINK, SECONDARY_LINK } from "@/components/site/not-found-view";
import { Link } from "@/i18n/navigation";

/**
 * 404 inside the site: for notFound() in any page (unknown product slug, legal page, …) and,
 * through app/[locale]/[...rest], for every unknown URL under /ar and /en. Rendered in the
 * locale layout, so the header, footer and language switch are there.
 */
export default async function LocaleNotFound() {
  const t = await getTranslations("NotFound");
  return (
    <NotFoundView
      eyebrow={t("eyebrow")}
      title={t("title")}
      body={t("body")}
      readout={t("readout")}
      links={
        <>
          <Link href="/" className={PRIMARY_LINK}>
            {t("home")}
          </Link>
          <Link href="/shop" className={SECONDARY_LINK}>
            {t("shop")}
          </Link>
          <Link href="/contact" className={SECONDARY_LINK}>
            {t("contact")}
          </Link>
        </>
      }
    />
  );
}
