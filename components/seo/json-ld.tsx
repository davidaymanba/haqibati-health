import { type JsonLdObject, serializeJsonLd } from "@/lib/seo/jsonld";

/** Renders schema.org structured data. Content is escaped by serializeJsonLd. */
export function JsonLd({ data }: { data: JsonLdObject | JsonLdObject[] }) {
  return (
    <script
      type="application/ld+json"
      // Safe: serializeJsonLd escapes "<", so the payload cannot break out of the tag.
      dangerouslySetInnerHTML={{ __html: serializeJsonLd(data) }}
    />
  );
}
