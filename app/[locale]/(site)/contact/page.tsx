import type { Metadata } from "next";
import { NextIntlClientProvider } from "next-intl";
import { getLocale, getTranslations } from "next-intl/server";

import { ContactForm } from "@/components/site/forms/contact-form";
import { Section } from "@/components/site/section";
import { BRAND } from "@/lib/brand";
import { getSettings } from "@/lib/data/content";
import { clientMessages } from "@/lib/i18n/client-messages";
import { formatPhone, whatsappUrl } from "@/lib/settings/schema";
import { pageMetadata } from "@/lib/seo/metadata";

export async function generateMetadata(): Promise<Metadata> {
  const [t, locale] = await Promise.all([getTranslations("Contact"), getLocale()]);
  return pageMetadata({
    href: "/contact",
    title: t("title"),
    description: t("metaDescription", { brand: BRAND[locale] }),
  });
}

export default async function ContactPage() {
  const [t, settings] = await Promise.all([getTranslations("Contact"), getSettings()]);
  const whatsapp = settings["contact.whatsapp"];
  const phone = settings["contact.phone"];
  return (
    <Section title={t("title")} intro={t("intro")} headingLevel="h1">
      <div className="grid gap-12 lg:grid-cols-3">
        <div className="lg:col-span-2">
          <NextIntlClientProvider messages={await clientMessages("Common", "Contact", "Forms")}>
            <ContactForm />
          </NextIntlClientProvider>
        </div>
        {whatsapp || phone ? (
          <aside className="space-y-3 rounded-2xl border border-line bg-surface p-6 text-sm">
            <p className="text-muted">{t("orWhatsapp")}</p>
            {whatsapp ? (
              <a
                href={whatsappUrl(whatsapp)}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex rounded-md bg-[#25D366] px-4 py-2 font-medium text-[#0b3d20]"
              >
                WhatsApp
              </a>
            ) : null}
            {phone ? (
              <p>
                <a href={`tel:${phone}`} className="hover:text-vital-green">
                  <bdi dir="ltr">{formatPhone(phone)}</bdi>
                </a>
              </p>
            ) : null}
          </aside>
        ) : null}
      </div>
    </Section>
  );
}
