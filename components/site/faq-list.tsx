import { Plus } from "lucide-react";

import { JsonLd } from "@/components/seo/json-ld";
import { faqLd } from "@/lib/seo/jsonld";

export type FaqItem = { q: string; a: string };

/**
 * Native <details> accordion: works without JS and with the keyboard out of the box.
 * Also emits FAQPage JSON-LD (one FaqList per page).
 */
export function FaqList({ items }: { items: FaqItem[] }) {
  if (items.length === 0) return null;
  return (
    <>
      <JsonLd data={faqLd(items)} />
      <div className="divide-y divide-line rounded-2xl border border-line bg-surface/40">
        {items.map((item) => (
          <details key={item.q} className="group px-5">
            <summary className="flex cursor-pointer list-none items-center justify-between gap-4 py-5 font-medium [&::-webkit-details-marker]:hidden">
              {item.q}
              <Plus
                aria-hidden="true"
                className="size-5 shrink-0 text-muted transition-transform group-open:rotate-45"
              />
            </summary>
            <p className="pb-5 leading-relaxed whitespace-pre-line text-muted">{item.a}</p>
          </details>
        ))}
      </div>
    </>
  );
}
