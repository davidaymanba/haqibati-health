import type { Locale } from "@/i18n/routing";
import { formatSar, percentOff } from "@/lib/money";

/**
 * What a customer sees for a price (§10: no fake discounts).
 * - Free products say "Free", never a crossed-out price.
 * - A compare-at price appears only when `salePrice` is set and lower than `regularPrice`;
 *   admin sets salePrice only for genuine discounts (seed data never does).
 */
export type PriceView =
  | { kind: "free" }
  | {
      kind: "paid";
      amount: number;
      formatted: string;
      compareAt: { amount: number; formatted: string; percentOff: number } | null;
    };

export function priceView(
  row: { regularPrice: number; salePrice: number | null },
  locale: Locale,
): PriceView {
  const onSale = row.salePrice !== null && row.salePrice < row.regularPrice;
  const amount = onSale ? (row.salePrice as number) : row.regularPrice;
  if (amount === 0) return { kind: "free" };
  return {
    kind: "paid",
    amount,
    formatted: formatSar(amount, locale),
    compareAt: onSale
      ? {
          amount: row.regularPrice,
          formatted: formatSar(row.regularPrice, locale),
          percentOff: percentOff(row.regularPrice, amount),
        }
      : null,
  };
}
