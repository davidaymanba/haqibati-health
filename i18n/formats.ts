import type { Formats } from "next-intl";

/**
 * Shared ICU formats.
 * `arab`: Arabic-Indic digits (٢٩٩) for numbers in Arabic body text: write `{n, number, arab}`
 * in messages/ar.json. Plain "ar" formats with Western digits, which we keep for monitor readouts.
 */
export const formats = {
  number: {
    arab: { numberingSystem: "arab" },
  },
} satisfies Formats;
