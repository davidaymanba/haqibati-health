import { getLocale } from "next-intl/server";

import { getSettings } from "@/lib/data/content";
import { organizationLd, websiteLd } from "@/lib/seo/jsonld";

import { JsonLd } from "./json-ld";

/** Organization + WebSite structured data, rendered once on the home page. */
export async function SiteJsonLd() {
  const [locale, settings] = await Promise.all([getLocale(), getSettings()]);
  return <JsonLd data={[organizationLd(locale, settings), websiteLd(locale)]} />;
}
