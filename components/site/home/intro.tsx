import { getTranslations } from "next-intl/server";

import { flatPath } from "@/lib/motion/ecg";

import { IntroLoader } from "./intro-loader";
import { INTRO_SCRIPT } from "./intro-script";

const STATIC_FLAT = flatPath({ beats: 3, beatWidth: 100, height: 100 });

/**
 * "Flatline → Revival" (§3.1). The overlay is in the static HTML so it can cover the page
 * from the first paint; the interactive controller is a deferred chunk (not in the 200 KB).
 */
export async function Intro() {
  const t = await getTranslations("Intro");
  return (
    <>
      <script dangerouslySetInnerHTML={{ __html: INTRO_SCRIPT }} />
      <div
        id="intro"
        role="region"
        aria-label={t("label")}
        className="intro fixed inset-0 z-50 flex-col items-center justify-center gap-10 bg-background px-6 text-center"
      >
        <div aria-hidden="true" className="intro-flood pointer-events-none absolute inset-0" />
        <p className="relative text-3xl font-bold text-balance sm:text-5xl">{t("headline")}</p>
        <div id="intro-stage" className="relative h-28 w-full max-w-3xl">
          <svg
            aria-hidden="true"
            viewBox="0 0 300 100"
            preserveAspectRatio="none"
            className="intro-static block h-full w-full text-muted"
          >
            <path
              d={STATIC_FLAT}
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              vectorEffect="non-scaling-stroke"
            />
          </svg>
        </div>
        <p className="relative mt-10 text-sm text-muted">
          <span className="pointer-coarse:hidden">{t("hint")}</span>
          <span className="hidden pointer-coarse:inline">{t("hintTouch")}</span>
        </p>
        <button
          type="button"
          data-intro-skip=""
          className="absolute end-6 top-6 rounded-md border border-line px-4 py-2 text-sm text-muted hover:text-foreground"
        >
          {t("skip")}
        </button>
      </div>
      <IntroLoader
        labels={{
          compressions: t("compressions"),
          soundOn: t("soundOn"),
          soundOff: t("soundOff"),
          revived: t("revived"),
        }}
      />
    </>
  );
}
