import { getLocale, getTranslations } from "next-intl/server";

import MonitorCard from "@/components/reactbits/MonitorCard";
import { Link } from "@/i18n/navigation";
import type { ProductCardData } from "@/lib/data/catalog";
import { localized } from "@/lib/i18n/pick";

import { Price } from "./price";

/** Product as a small patient-monitor screen (§3.4). The whole card is one link target. */
export async function ProductCard({
  product,
  headingLevel = "h3",
}: {
  product: ProductCardData;
  headingLevel?: "h2" | "h3";
}) {
  const locale = await getLocale();
  const t = await getTranslations("Catalog");
  const Heading = headingLevel;
  const title = localized(product, "title", locale);
  const shortDesc = localized(product, "shortDesc", locale);

  return (
    <MonitorCard className="group relative flex h-full flex-col gap-4 p-5">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 rounded-2xl scanlines"
      />
      <div className="relative flex items-center justify-between gap-2 font-mono text-[11px] tracking-wider text-muted uppercase">
        <span dir="ltr" className="text-vital-green">
          {product.family.toUpperCase()}
        </span>
        <span>
          {t(`types.${product.type}`)}
          {product.level ? ` · ${t(`levels.${product.level}`)}` : null}
        </span>
      </div>
      <Heading className="relative text-lg leading-snug font-semibold text-balance">
        <Link
          href={`/shop/${product.slug}`}
          className="after:absolute after:inset-0 after:rounded-2xl focus-visible:outline-none"
        >
          {title}
        </Link>
      </Heading>
      {shortDesc ? <p className="relative line-clamp-2 text-sm text-muted">{shortDesc}</p> : null}
      <div className="relative mt-auto flex items-end justify-between gap-2 border-t border-line pt-4">
        <Price product={product} />
        <span
          aria-hidden="true"
          className="text-sm text-muted transition-colors group-hover:text-foreground"
        >
          {t("viewProduct")}
        </span>
      </div>
    </MonitorCard>
  );
}

export async function ProductGrid({
  products,
  headingLevel,
}: {
  products: ProductCardData[];
  headingLevel?: "h2" | "h3";
}) {
  return (
    <ul data-product-grid="" className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
      {products.map((p) => (
        <li key={p.id}>
          <ProductCard product={p} headingLevel={headingLevel} />
        </li>
      ))}
    </ul>
  );
}
