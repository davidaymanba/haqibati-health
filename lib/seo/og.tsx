import "server-only";

import { readFile } from "node:fs/promises";
import { join } from "node:path";

import { ImageResponse } from "next/og";

import type { Locale } from "@/i18n/routing";
import { BRAND } from "@/lib/brand";

import { OG_SIZE } from "./og-size";
import { bidiRuns, wrapWords } from "./og-text";

export { OG_CONTENT_TYPE, OG_SIZE } from "./og-size";

const COLORS = {
  bg: "#0a0a0b",
  text: "#f5f5f4",
  muted: "#a1a1aa",
  red: "#e5383b",
  green: "#2ee59d",
};

// IBM Plex Sans Arabic (OFL, assets/fonts/OFL.txt) covers Arabic and Latin.
let fonts: Promise<{ name: string; data: Buffer; weight: 400 | 700 }[]> | undefined;
function loadFonts() {
  fonts ??= Promise.all(
    (["Regular", "Bold"] as const).map(async (w) => ({
      name: "Plex",
      data: await readFile(join(process.cwd(), `assets/fonts/IBMPlexSansArabic-${w}.ttf`)),
      weight: w === "Bold" ? (700 as const) : (400 as const),
    })),
  );
  return fonts;
}

/** A flat line with one PQRST beat, drawn across the card. */
const ECG_POINTS =
  "0,60 560,60 600,60 615,50 630,60 650,60 662,72 680,0 698,110 712,60 740,60 765,40 790,60 1200,60";

/** One line of text, laid out as direction runs (see og-text.ts). */
function Line({
  text,
  rtl,
  size,
  style,
}: {
  text: string;
  rtl: boolean;
  size: number;
  style?: React.CSSProperties;
}) {
  return (
    <div
      style={{
        display: "flex",
        flexDirection: rtl ? "row-reverse" : "row",
        gap: Math.round(size * 0.28),
        fontSize: size,
        ...style,
      }}
    >
      {bidiRuns(text, rtl ? "rtl" : "ltr").map((run, i) => (
        <span key={i}>{run.text}</span>
      ))}
    </div>
  );
}

export type OgCard = {
  locale: Locale;
  eyebrow?: string;
  title: string;
  subtitle?: string;
  /** Big monitor-style figure (e.g. the CPR rate), shown in green. */
  metric?: { value: string; unit: string };
};

/** The shared 1200×630 card: brand, optional eyebrow, wrapped title, subtitle, ECG trace. */
export async function renderOgCard(card: OgCard): Promise<ImageResponse> {
  const rtl = card.locale === "ar";
  const align = rtl ? "flex-end" : "flex-start";
  const titleLines = wrapWords(card.title, card.metric ? 30 : 26, card.metric ? 2 : 3);
  const titleSize = titleLines.length > 2 ? 60 : 72;
  const subtitleLines = card.subtitle ? wrapWords(card.subtitle, 56, 2) : [];

  return new ImageResponse(
    <div
      style={{
        display: "flex",
        flexDirection: "column",
        justifyContent: "space-between",
        width: "100%",
        height: "100%",
        padding: "56px 72px",
        background: COLORS.bg,
        color: COLORS.text,
        fontFamily: "Plex",
      }}
    >
      <div
        style={{
          display: "flex",
          alignItems: "center",
          flexDirection: rtl ? "row-reverse" : "row",
          justifyContent: "flex-start",
          fontSize: 34,
          fontWeight: 700,
        }}
      >
        <div
          style={{
            width: 22,
            height: 22,
            borderRadius: 11,
            background: COLORS.red,
            marginRight: rtl ? 0 : 16,
            marginLeft: rtl ? 16 : 0,
          }}
        />
        <Line text={BRAND[card.locale]} rtl={rtl} size={34} />
      </div>

      <div style={{ display: "flex", flexDirection: "column", alignItems: align, gap: 8 }}>
        {card.eyebrow ? (
          <Line text={card.eyebrow} rtl={rtl} size={30} style={{ color: COLORS.green }} />
        ) : null}
        {card.metric ? (
          <div
            style={{
              display: "flex",
              alignItems: "baseline",
              gap: 16,
              color: COLORS.green,
              flexDirection: rtl ? "row-reverse" : "row",
            }}
          >
            <span style={{ fontSize: 150, fontWeight: 700, lineHeight: 1 }}>
              {card.metric.value}
            </span>
            <Line text={card.metric.unit} rtl={rtl} size={40} />
          </div>
        ) : null}
        {titleLines.map((line) => (
          <Line
            key={line}
            text={line}
            rtl={rtl}
            size={titleSize}
            style={{ fontWeight: 700, lineHeight: 1.25 }}
          />
        ))}
        {subtitleLines.map((line, i) => (
          <Line
            key={line}
            text={line}
            rtl={rtl}
            size={32}
            style={{ color: COLORS.muted, marginTop: i === 0 ? 8 : 0 }}
          />
        ))}
      </div>

      <svg
        width="1056"
        height="110"
        viewBox="0 0 1200 110"
        // Satori rejects `transform: undefined`, so the style is only set when mirroring.
        {...(rtl ? { style: { transform: "scaleX(-1)" } } : {})}
      >
        <polyline
          points={ECG_POINTS}
          fill="none"
          stroke={COLORS.red}
          strokeWidth="5"
          strokeLinejoin="round"
        />
      </svg>
    </div>,
    { ...OG_SIZE, fonts: await loadFonts() },
  );
}
