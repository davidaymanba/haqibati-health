import type { Locale } from "@/i18n/routing";

/** Money is stored as integer halalas (SAR × 100). Never floats. */
export type Halalas = number & { readonly __brand?: "halalas" };

/** Converts a SAR amount given as a decimal string or number (max 2 decimals) to halalas, exactly. */
export function sarToHalalas(sar: string | number): Halalas {
  const text = typeof sar === "number" ? sar.toString() : sar.trim();
  const match = /^(\d+)(?:\.(\d{1,2}))?$/.exec(text);
  if (!match) throw new Error(`Invalid SAR amount: ${String(sar)}`);
  const riyals = Number(match[1]);
  const fraction = Number((match[2] ?? "").padEnd(2, "0"));
  const value = riyals * 100 + fraction;
  if (!Number.isSafeInteger(value)) throw new Error(`SAR amount out of range: ${String(sar)}`);
  return value;
}

export function assertHalalas(value: number): asserts value is Halalas {
  if (!Number.isSafeInteger(value) || value < 0) {
    throw new Error(`Invalid halalas value: ${value}`);
  }
}

/**
 * Formats a price for display. Arabic uses Arabic-Indic digits (٢٩٩) per the owner's decision;
 * whole riyals are shown without decimals.
 */
export function formatSar(halalas: number, locale: Locale): string {
  assertHalalas(halalas);
  const whole = halalas % 100 === 0;
  return new Intl.NumberFormat(locale === "ar" ? "ar-SA-u-nu-arab" : "en-SA", {
    style: "currency",
    currency: "SAR",
    minimumFractionDigits: whole ? 0 : 2,
    maximumFractionDigits: 2,
  }).format(halalas / 100);
}

/** Percentage discount, integer-rounded down, so we never overstate a saving. */
export function percentOff(regular: number, sale: number): number {
  assertHalalas(regular);
  assertHalalas(sale);
  if (regular === 0 || sale >= regular) return 0;
  return Math.floor(((regular - sale) * 100) / regular);
}

/** Halalas → machine-readable SAR decimal ("299.00"), for JSON-LD and feeds. Integer math only. */
export function halalasToDecimal(halalas: number): string {
  assertHalalas(halalas);
  return `${Math.floor(halalas / 100)}.${String(halalas % 100).padStart(2, "0")}`;
}

/**
 * The bare SAR amount for contexts that can't render currency symbols or bidi marks (OG
 * images): "٢٩٩" / "299", "٢٩٩٫٥٠" / "299.50". Wrap it in a message for the currency word.
 */
export function formatSarAmount(halalas: number, locale: Locale): string {
  assertHalalas(halalas);
  const whole = halalas % 100 === 0;
  return new Intl.NumberFormat(locale === "ar" ? "ar-SA-u-nu-arab" : "en-SA", {
    minimumFractionDigits: whole ? 0 : 2,
    maximumFractionDigits: 2,
  })
    .format(halalas / 100)
    .replace(/[؜‎‏]/g, "");
}
