import { getTranslations } from "next-intl/server";

import { Section } from "@/components/site/section";
import { Link } from "@/i18n/navigation";
import { pageMetadata } from "@/lib/seo/metadata";

/** Placeholder for the commerce pages until Phase 4. noindex is set by each route. */
export async function PendingPage({
  titleKey,
}: {
  titleKey: "cartTitle" | "checkoutTitle" | "successTitle" | "failedTitle";
}) {
  const t = await getTranslations("Pending");
  return (
    <Section title={t(titleKey)} intro={t("body")} headingLevel="h1">
      <div className="flex flex-wrap gap-3">
        <Link
          href="/shop"
          className="rounded-md bg-pulse-red px-5 py-2.5 font-medium text-white hover:bg-pulse-deep"
        >
          {t("shop")}
        </Link>
        <Link
          href="/contact"
          className="rounded-md border border-line px-5 py-2.5 hover:bg-surface"
        >
          {t("contact")}
        </Link>
      </div>
    </Section>
  );
}

export async function pendingMetadata(
  titleKey: "cartTitle" | "checkoutTitle" | "successTitle" | "failedTitle",
) {
  const t = await getTranslations("Pending");
  return pageMetadata({ href: "/", title: t(titleKey), noindex: true });
}
