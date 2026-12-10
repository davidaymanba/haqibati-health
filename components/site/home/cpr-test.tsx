"use client";

import { useLocale, useTranslations } from "next-intl";
import { useRef, useState } from "react";

import { Link } from "@/i18n/navigation";
import {
  acceptPress,
  gaugePosition,
  liveRate,
  scoreRun,
  TARGET_MAX,
  TARGET_MIN,
  TOTAL_COMPRESSIONS,
  zoneOf,
  type CprResult,
  type Zone,
} from "@/lib/cpr/rate";

const ZONE_COLOR: Record<Zone, string> = {
  slow: "text-warn-amber",
  good: "text-vital-green",
  fast: "text-pulse-red",
};
const ANNOUNCE_EVERY = 5;
const GAUGE = { min: 60, max: 160 };

/**
 * "Try it with your hands" (§3.2). Mouse, touch, or Space/Enter on the focused button.
 * Readouts use Western digits like a real monitor (owner decision).
 */
export default function CprTest() {
  const t = useTranslations("Cpr");
  const locale = useLocale();
  const presses = useRef<number[]>([]);
  const chest = useRef<HTMLButtonElement>(null);
  const [count, setCount] = useState(0);
  const [rate, setRate] = useState<number | null>(null);
  const [announcement, setAnnouncement] = useState("");
  const [result, setResult] = useState<CprResult | null>(null);
  const [copied, setCopied] = useState(false);

  const press = () => {
    if (result) return;
    const now = performance.now();
    const { accept, restart } = acceptPress(presses.current, now);
    if (!accept) return;
    presses.current = restart ? [now] : [...presses.current, now];
    const n = presses.current.length;
    const r = liveRate(presses.current);

    navigator.vibrate?.(15);
    chest.current?.animate([{ scale: 1 }, { scale: 0.94 }, { scale: 1 }], { duration: 180 });

    setCount(n);
    setRate(r);
    if (r !== null && n % ANNOUNCE_EVERY === 0) {
      setAnnouncement(t("liveAnnounce", { rate: r, zone: t(`zones.${zoneOf(r)}`) }));
    }
    if (n >= TOTAL_COMPRESSIONS) {
      const final = scoreRun(presses.current);
      setResult(final);
      if (final) {
        setAnnouncement(t("result", { rate: final.rate, grade: t(`grades.${final.grade}`) }));
      }
    }
  };

  const reset = () => {
    presses.current = [];
    setCount(0);
    setRate(null);
    setResult(null);
    setCopied(false);
    setAnnouncement("");
    chest.current?.focus();
  };

  const share = async () => {
    if (!result) return;
    const url = `${window.location.origin}/${locale}/rhythm/${result.rate}`;
    const text = t("shareText", { rate: result.rate });
    try {
      if (navigator.share) {
        await navigator.share({ text, url });
      } else {
        await navigator.clipboard.writeText(`${text} ${url}`);
        setCopied(true);
      }
    } catch {
      // The user closed the share sheet: nothing to do.
    }
  };

  const zone = rate === null ? null : zoneOf(rate);

  return (
    <div className="grid items-center gap-10 lg:grid-cols-2">
      <div className="flex flex-col items-center gap-4">
        <button
          ref={chest}
          type="button"
          onPointerDown={(e) => {
            if (e.button === 0) press();
          }}
          onKeyDown={(e) => {
            if (e.code !== "Space" && e.code !== "Enter") return;
            e.preventDefault(); // no click, no page scroll
            if (!e.repeat) press();
          }}
          onClick={(e) => e.preventDefault()}
          disabled={result !== null}
          aria-describedby="cpr-hint"
          className="relative grid size-64 touch-manipulation place-items-center rounded-full border border-line bg-surface select-none disabled:opacity-60 sm:size-72"
        >
          <span className="sr-only">{t("pressLabel")}</span>
          {/* Stylised chest: abstract, not anatomical (§3.2). */}
          <svg aria-hidden="true" viewBox="0 0 200 200" className="size-48 text-muted">
            <path
              d="M40 60c20-25 100-25 120 0l10 90c-30 25-110 25-140 0z"
              fill="currentColor"
              opacity="0.12"
              stroke="currentColor"
              strokeWidth="2"
            />
            <path d="M100 55v40" stroke="currentColor" strokeWidth="2" opacity="0.4" />
            <circle
              cx="100"
              cy="105"
              r="22"
              className="fill-pulse-red/25 stroke-pulse-red"
              strokeWidth="3"
            />
            <circle cx="100" cy="105" r="10" className="fill-pulse-red" />
          </svg>
        </button>
        <p id="cpr-hint" className="max-w-xs text-center text-sm text-muted">
          {t("pressHint")}
        </p>
      </div>

      <div className="space-y-6">
        {/* Monitor readout */}
        <div className="rounded-2xl border border-line bg-surface p-6 font-mono" dir="ltr">
          <div className="flex items-end justify-between">
            <p className={`text-6xl tabular-nums ${zone ? ZONE_COLOR[zone] : "text-muted"}`}>
              {rate ?? "--"}
              <span className="ms-1 text-base text-muted">{t("rateUnit")}</span>
            </p>
            <p className="text-sm text-muted tabular-nums">
              {count}/{TOTAL_COMPRESSIONS}
            </p>
          </div>
          <p className={`mt-2 text-sm ${zone ? ZONE_COLOR[zone] : "text-muted"}`} dir="auto">
            {zone ? t(`zones.${zone}`) : t("waiting")}
          </p>

          <div
            role="img"
            aria-label={t("gaugeLabel")}
            className="relative mt-6 h-3 rounded-full bg-surface-2"
          >
            <div
              className="absolute inset-y-0 rounded-full bg-vital-green/30"
              style={{
                insetInlineStart: `${gaugePosition(TARGET_MIN, GAUGE.min, GAUGE.max) * 100}%`,
                width: `${(gaugePosition(TARGET_MAX, GAUGE.min, GAUGE.max) - gaugePosition(TARGET_MIN, GAUGE.min, GAUGE.max)) * 100}%`,
              }}
            />
            <div
              hidden={rate === null}
              className="absolute inset-0 transition-transform duration-300 ease-out"
              style={{
                transform: `translateX(${rate === null ? 0 : gaugePosition(rate, GAUGE.min, GAUGE.max) * 100}%)`,
              }}
            >
              <span className="absolute -top-1.5 -ms-0.5 h-6 w-1 rounded bg-foreground" />
            </div>
          </div>
          <div className="mt-2 flex justify-between text-[11px] text-muted">
            <span>{GAUGE.min}</span>
            <span>
              {TARGET_MIN}–{TARGET_MAX}
            </span>
            <span>{GAUGE.max}</span>
          </div>
        </div>

        <p aria-live="polite" className="sr-only">
          {announcement}
        </p>

        {result ? (
          <div className="space-y-4 rounded-2xl border border-vital-green/40 bg-vital-green/5 p-6">
            <h3 className="text-sm text-muted">{t("resultTitle")}</h3>
            <p className="text-2xl font-bold">
              {t("result", { rate: result.rate, grade: t(`grades.${result.grade}`) })}
            </p>
            <p className="text-sm text-muted">{t("consistency", { n: result.consistency })}</p>
            <div className="flex flex-wrap gap-3">
              <button
                type="button"
                onClick={share}
                className="rounded-md bg-pulse-red px-4 py-2 font-medium text-white hover:bg-pulse-deep"
              >
                {t("share")}
              </button>
              <button
                type="button"
                onClick={reset}
                className="rounded-md border border-line px-4 py-2"
              >
                {t("retry")}
              </button>
              <Link
                href="/quiz/bls"
                className="rounded-md px-4 py-2 text-vital-green underline-offset-4 hover:underline"
              >
                {t("quizCta")}
              </Link>
            </div>
            {copied ? (
              <p role="status" className="text-sm text-vital-green">
                {t("copied")}
              </p>
            ) : null}
          </div>
        ) : null}

        <p className="text-xs text-muted">{t("disclaimer")}</p>
      </div>
    </div>
  );
}
