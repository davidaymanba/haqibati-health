import { getFormatter, getTranslations } from "next-intl/server";

import { HEARTBEAT_BPM } from "@/lib/motion/constants";

// Phase 0 preview: proves locale, direction, fonts, and tokens. Replaced by the real home page in Phase 3.
const TOKENS = [
  { name: "--bg", className: "bg-background" },
  { name: "--surface", className: "bg-surface" },
  { name: "--surface-2", className: "bg-surface-2" },
  { name: "--text", className: "bg-foreground" },
  { name: "--text-muted", className: "bg-muted" },
  { name: "--pulse-red", className: "bg-pulse-red" },
  { name: "--pulse-deep", className: "bg-pulse-deep" },
  { name: "--vital-green", className: "bg-vital-green" },
  { name: "--warn-amber", className: "bg-warn-amber" },
] as const;

export async function generateMetadata() {
  const t = await getTranslations("Home");
  return { title: t("title") };
}

export default async function HomePage() {
  const t = await getTranslations("Home");
  const format = await getFormatter();

  return (
    <div className="mx-auto max-w-6xl space-y-16 px-6 py-20">
      <h1 className="text-5xl font-bold tracking-tight text-balance sm:text-7xl">{t("title")}</h1>

      <section aria-labelledby="vitals" className="space-y-4">
        <h2 id="vitals" className="text-2xl font-semibold">
          {t("vitalsHeading")}
        </h2>
        <div className="inline-flex items-baseline gap-4 rounded-lg border border-line bg-surface px-6 py-4">
          <span dir="ltr" className="font-mono text-sm text-muted">
            HR
          </span>
          <span className="animate-heartbeat font-mono text-5xl text-vital-green tabular-nums">
            {format.number(HEARTBEAT_BPM)}
          </span>
        </div>
      </section>

      <section aria-labelledby="type" className="space-y-4">
        <h2 id="type" className="text-2xl font-semibold">
          {t("typeHeading")}
        </h2>
        <p className="text-xl">{t("typeSample")}</p>
        <p className="font-sans text-xl" dir="ltr" lang="en">
          Geist — The quick brown fox jumps over the lazy dog.
        </p>
        <p className="font-mono text-xl" dir="ltr" lang="en">
          JetBrains Mono — 0123456789 SpO₂ 98%
        </p>
      </section>

      <section aria-labelledby="tokens" className="space-y-4">
        <h2 id="tokens" className="text-2xl font-semibold">
          {t("tokensHeading")}
        </h2>
        <ul className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-5">
          {TOKENS.map((token) => (
            <li key={token.name} className="rounded-lg border border-line bg-surface p-3">
              <div className={`h-16 rounded-md border border-line ${token.className}`} />
              <code dir="ltr" className="mt-2 block font-mono text-xs text-muted">
                {token.name}
              </code>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
