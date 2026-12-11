import { getTranslations } from "next-intl/server";

import type { Locale } from "@/i18n/routing";
import { formatSar } from "@/lib/money";

export type SummaryLine = { key: string; title: string; amount: number; action?: React.ReactNode };

/** Lines and totals, shared by the cart, checkout and order pages. Amounts in halalas. */
export async function OrderSummary({
  lines,
  subtotal,
  discount,
  total,
  couponCode,
  locale,
}: {
  lines: SummaryLine[];
  subtotal: number;
  discount: number;
  total: number;
  couponCode?: string | null;
  locale: Locale;
}) {
  const t = await getTranslations("Cart");
  const money = (n: number) => (n === 0 ? t("free") : formatSar(n, locale));
  return (
    <div className="space-y-4">
      <ul className="divide-y divide-line rounded-2xl border border-line bg-surface">
        {lines.map((line) => (
          <li key={line.key} className="flex items-center justify-between gap-4 p-4">
            <span className="font-medium">{line.title}</span>
            <span className="flex shrink-0 items-center gap-3">
              <span className="tabular-nums">{money(line.amount)}</span>
              {line.action}
            </span>
          </li>
        ))}
      </ul>
      <dl className="space-y-2 rounded-2xl border border-line p-4">
        <div className="flex justify-between gap-4">
          <dt className="text-muted">{t("subtotal")}</dt>
          <dd className="tabular-nums">{money(subtotal)}</dd>
        </div>
        {discount > 0 ? (
          <div className="flex justify-between gap-4">
            <dt className="text-muted">
              {couponCode ? t("discountWithCode", { code: couponCode }) : t("discount")}
            </dt>
            <dd className="tabular-nums">−{formatSar(discount, locale)}</dd>
          </div>
        ) : null}
        <div className="flex justify-between gap-4 border-t border-line pt-2 text-lg font-bold">
          <dt>{t("total")}</dt>
          <dd className="tabular-nums" data-testid="order-total">
            {money(total)}
          </dd>
        </div>
      </dl>
    </div>
  );
}
