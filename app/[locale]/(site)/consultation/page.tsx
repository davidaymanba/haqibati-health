import { CalendarClock, CreditCard, Video } from "lucide-react";
import { getLocale, getTranslations } from "next-intl/server";
import { Suspense } from "react";

import { Price } from "@/components/site/catalog/price";
import { BookingSection } from "@/components/site/commerce/booking-section";
import { familyMetadata } from "@/components/site/family-page";
import { FaqList } from "@/components/site/faq-list";
import { Section } from "@/components/site/section";
import { getProducts } from "@/lib/data/catalog";
import { getFaqs, getSettings } from "@/lib/data/content";
import { localized } from "@/lib/i18n/pick";
import { whatsappUrl } from "@/lib/settings/schema";
import { serviceLd } from "@/lib/seo/jsonld";
import { JsonLd } from "@/components/seo/json-ld";
import { priceView } from "@/lib/catalog/price";

export const generateMetadata = () => familyMetadata("consultation");

const STEPS = [
  { key: "pick", Icon: CalendarClock },
  { key: "pay", Icon: CreditCard },
  { key: "meet", Icon: Video },
] as const;

/** Consultation sales page (§5) with the booking calendar (§7.5). */
export default async function ConsultationPage() {
  const [t, fam, locale, products, faqs, settings] = await Promise.all([
    getTranslations("Families.consultation"),
    getTranslations("Families"),
    getLocale(),
    getProducts({ family: "consultation" }),
    getFaqs("consultation"),
    getSettings(),
  ]);
  const product = products[0];
  const whatsapp = settings["contact.whatsapp"];

  const price = product ? priceView(product, locale) : null;

  return (
    <>
      <JsonLd
        data={serviceLd(locale, {
          name: t("title"),
          description: t("metaDescription"),
          href: "/consultation",
          price: price?.kind === "paid" ? price.amount : null,
        })}
      />
      <Section title={t("title")} intro={t("intro")} headingLevel="h1">
        {product ? (
          <div className="flex max-w-xl flex-wrap items-center justify-between gap-4 rounded-2xl border border-line bg-surface p-5">
            <div>
              <p className="text-sm text-muted">{localized(product, "title", locale)}</p>
              <Price product={product} size="lg" />
            </div>
          </div>
        ) : null}
      </Section>
      <Section id="how" title={t("howTitle")} className="pt-0 sm:pt-0">
        <ol className="grid gap-4 md:grid-cols-3">
          {STEPS.map(({ key, Icon }) => (
            <li
              key={key}
              className="flex items-center gap-3 rounded-2xl border border-line bg-surface p-5"
            >
              <Icon aria-hidden="true" className="size-6 shrink-0 text-vital-green" />
              <span>{t(`steps.${key}`)}</span>
            </li>
          ))}
        </ol>
        {whatsapp ? (
          <p className="mt-8 flex flex-wrap items-center gap-4 text-muted">
            {t("questions")}
            <a
              href={whatsappUrl(whatsapp)}
              target="_blank"
              rel="noopener noreferrer"
              className="rounded-md border border-line px-4 py-2 text-foreground hover:bg-surface"
            >
              WhatsApp
            </a>
          </p>
        ) : null}
      </Section>
      <Section id="book" title={t("bookTitle")} className="pt-0 sm:pt-0">
        <Suspense fallback={<div className="min-h-[100svh]" />}>
          <BookingSection />
        </Suspense>
      </Section>
      {faqs.length > 0 ? (
        <Section id="faq" title={fam("faq")}>
          <FaqList
            items={faqs.map((f) => ({
              q: localized(f, "q", locale),
              a: localized(f, "a", locale),
            }))}
          />
        </Section>
      ) : null}
    </>
  );
}
