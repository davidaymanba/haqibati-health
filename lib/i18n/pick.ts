import type { Locale } from "@/i18n/routing";

type Bilingual<K extends string> = { [P in `${K}Ar`]: unknown } & { [P in `${K}En`]?: unknown };
type ValueOf<T, K extends string> = T extends Record<`${K}Ar`, infer V> ? V : never;

/**
 * Reads a bilingual field (`titleAr` / `titleEn`) for a locale.
 * Arabic is the source language: when the English value is empty, Arabic is returned
 * and `missing` is true, so admin can flag "missing translation".
 */
export function pick<T extends Bilingual<K>, K extends string>(
  row: T,
  field: K,
  locale: Locale,
): { value: ValueOf<T, K>; missing: boolean } {
  const ar = row[`${field}Ar` as keyof T] as ValueOf<T, K>;
  if (locale === "ar") return { value: ar, missing: false };
  const en = row[`${field}En` as keyof T];
  const empty = en === null || en === undefined || (typeof en === "string" && en.trim() === "");
  return empty ? { value: ar, missing: true } : { value: en as ValueOf<T, K>, missing: false };
}

/** Shorthand when only the value is needed. */
export function localized<T extends Bilingual<K>, K extends string>(
  row: T,
  field: K,
  locale: Locale,
) {
  return pick(row, field, locale).value;
}
