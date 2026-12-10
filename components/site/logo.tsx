import { getLocale } from "next-intl/server";

import { BRAND } from "@/lib/brand";

/**
 * TODO(content): placeholder wordmark until the new logo is designed (see CONTENT_TODO.md).
 * Swap the contents of this component only — everything else imports <Logo />.
 */
export async function Logo() {
  const locale = await getLocale();

  return (
    <span className="inline-flex items-center gap-2 text-lg font-semibold tracking-tight">
      <svg
        aria-hidden="true"
        viewBox="0 0 32 16"
        className="h-4 w-8 text-pulse-red rtl:-scale-x-100"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <path d="M1 9h8l2-5 4 10 3-7 2 2h11" />
      </svg>
      {BRAND[locale]}
    </span>
  );
}
