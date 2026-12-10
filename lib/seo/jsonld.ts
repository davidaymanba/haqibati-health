import type { Locale } from "@/i18n/routing";
import { BRAND } from "@/lib/brand";
import { priceView } from "@/lib/catalog/price";
import { halalasToDecimal } from "@/lib/money";
import type { Settings } from "@/lib/settings/schema";

import { absoluteUrl, localeUrl } from "./urls";

/**
 * schema.org builders (§9). Only facts we hold are emitted: no ratings, reviews or
 * accreditation claims (§10). Each returns a plain object for <JsonLd>.
 */
export type JsonLdObject = { "@context"?: string; "@type": string; [key: string]: unknown };

const CONTEXT = "https://schema.org";
const orgId = () => absoluteUrl("/#organization");
const siteId = () => absoluteUrl("/#website");

export function organizationLd(locale: Locale, settings: Settings): JsonLdObject {
  const sameAs = Object.values(settings.social ?? {}).filter(Boolean);
  const phone = settings["contact.phone"];
  const email = settings["contact.email"];
  return {
    "@context": CONTEXT,
    "@type": "Organization",
    "@id": orgId(),
    name: BRAND[locale],
    alternateName: BRAND[locale === "ar" ? "en" : "ar"],
    url: localeUrl("/", locale),
    ...(sameAs.length ? { sameAs } : {}),
    ...(phone || email
      ? {
          contactPoint: {
            "@type": "ContactPoint",
            contactType: "customer service",
            areaServed: "SA",
            availableLanguage: ["ar", "en"],
            ...(phone ? { telephone: phone } : {}),
            ...(email ? { email } : {}),
          },
        }
      : {}),
  };
}

export function websiteLd(locale: Locale): JsonLdObject {
  return {
    "@context": CONTEXT,
    "@type": "WebSite",
    "@id": siteId(),
    name: BRAND[locale],
    url: localeUrl("/", locale),
    inLanguage: locale,
    publisher: { "@id": orgId() },
    potentialAction: {
      "@type": "SearchAction",
      target: `${localeUrl("/shop", locale)}?q={search_term_string}`,
      "query-input": "required name=search_term_string",
    },
  };
}

export function breadcrumbLd(
  locale: Locale,
  items: readonly { label: string; href?: string }[],
): JsonLdObject {
  return {
    "@context": CONTEXT,
    "@type": "BreadcrumbList",
    itemListElement: items.map((item, i) => ({
      "@type": "ListItem",
      position: i + 1,
      name: item.label,
      ...(item.href ? { item: localeUrl(item.href, locale) } : {}),
    })),
  };
}

export function faqLd(items: readonly { q: string; a: string }[]): JsonLdObject {
  return {
    "@context": CONTEXT,
    "@type": "FAQPage",
    mainEntity: items.map((f) => ({
      "@type": "Question",
      name: f.q,
      acceptedAnswer: { "@type": "Answer", text: f.a },
    })),
  };
}

export function productLd(
  locale: Locale,
  p: {
    slug: string;
    title: string;
    description: string | null;
    category: string;
    regularPrice: number;
    salePrice: number | null;
    image?: string | null;
  },
): JsonLdObject {
  const price = priceView(p, locale);
  const amount = price.kind === "free" ? 0 : price.amount;
  const url = localeUrl(`/shop/${p.slug}`, locale);
  return {
    "@context": CONTEXT,
    "@type": "Product",
    name: p.title,
    ...(p.description ? { description: p.description } : {}),
    sku: p.slug,
    category: p.category,
    url,
    ...(p.image ? { image: absoluteUrl(p.image) } : {}),
    brand: { "@type": "Brand", name: BRAND[locale] },
    offers: {
      "@type": "Offer",
      url,
      price: halalasToDecimal(amount),
      priceCurrency: "SAR",
      availability: "https://schema.org/InStock",
      seller: { "@id": orgId() },
    },
  };
}

export function serviceLd(
  locale: Locale,
  s: { name: string; description: string; href: string; price?: number | null },
): JsonLdObject {
  return {
    "@context": CONTEXT,
    "@type": "Service",
    name: s.name,
    description: s.description,
    url: localeUrl(s.href, locale),
    provider: { "@id": orgId() },
    areaServed: { "@type": "Country", name: "SA" },
    availableChannel: { "@type": "ServiceChannel", serviceUrl: localeUrl(s.href, locale) },
    ...(s.price
      ? {
          offers: {
            "@type": "Offer",
            price: halalasToDecimal(s.price),
            priceCurrency: "SAR",
          },
        }
      : {}),
  };
}

/** Escapes "<" so a value can never close the <script> tag (Next JSON-LD guide). */
export function serializeJsonLd(data: JsonLdObject | JsonLdObject[]): string {
  return JSON.stringify(data).replace(/</g, "\\u003c");
}
