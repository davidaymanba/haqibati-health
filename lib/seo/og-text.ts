import { shapeArabic } from "./arabic-shape";

/**
 * Text helpers for Satori (next/og). Satori has no bidi algorithm and measures Arabic by its
 * unjoined glyphs, so raw Arabic comes out too wide and mixed lines out of order. Here a line
 * is split into single-direction runs; each Arabic run is pre-shaped into presentation forms
 * (arabic-shape.ts) and put in visual order, which Satori then draws left to right as given.
 * Verified visually against Satori's own rendering (Phase 3.5).
 */
const NBSP = " ";
const BIDI_CONTROLS = /[؜‎‏‪-‮⁦-⁩]/g;
const ARABIC_LETTER = /[؀-ٟٮ-ەۺ-ۿﭐ-﷿ﹰ-ﻼ]/;
const LTR_STRONG = /[A-Za-z0-9٠-٩۰-۹]/;

/** Greedy word wrap by character count; a word longer than the limit gets its own line. */
export function wrapWords(text: string, maxChars: number, maxLines = 3): string[] {
  const words = text.replace(BIDI_CONTROLS, "").trim().split(/\s+/).filter(Boolean);
  const lines: string[] = [];
  let current = "";
  for (const word of words) {
    const next = current ? `${current} ${word}` : word;
    if (current && next.length > maxChars) {
      lines.push(current);
      current = word;
    } else {
      current = next;
    }
  }
  if (current) lines.push(current);
  if (lines.length <= maxLines) return lines;
  const kept = lines.slice(0, maxLines);
  kept[maxLines - 1] = `${kept[maxLines - 1]}…`;
  return kept;
}

const MARK = /[\u064b-\u065f\u0670]/;
const MIRROR: Record<string, string> = {
  "(": ")",
  ")": "(",
  "[": "]",
  "]": "[",
  "{": "}",
  "}": "{",
  "«": "»",
  "»": "«",
  "<": ">",
  ">": "<",
};

/** Logical → visual order for an RTL run: reverse clusters (letter + its marks), mirror brackets. */
export function visualRtl(text: string): string {
  const clusters: string[] = [];
  for (const ch of text) {
    if (MARK.test(ch) && clusters.length > 0) clusters[clusters.length - 1] += ch;
    else clusters.push(MIRROR[ch] ?? ch);
  }
  return clusters.reverse().join("");
}

export type Run = { dir: "rtl" | "ltr"; text: string };

/**
 * Splits a line into direction runs, word by word. A word with an Arabic letter is RTL; one
 * with Latin letters or digits (numbers read left to right in both scripts) is LTR; a word of
 * punctuation only follows its neighbours when they agree, else the base direction. Runs are in logical order: an RTL line lays them
 * out right to left (flex-direction: row-reverse).
 */
export function bidiRuns(line: string, base: "rtl" | "ltr"): Run[] {
  const words = line.replace(BIDI_CONTROLS, "").split(/\s+/).filter(Boolean);
  const strong = words.map((w) =>
    ARABIC_LETTER.test(w) ? ("rtl" as const) : LTR_STRONG.test(w) ? ("ltr" as const) : null,
  );
  const runs: Run[] = [];
  words.forEach((word, i) => {
    let dir = strong[i];
    if (!dir) {
      // A neutral between two words of the same direction takes it; otherwise the base (UAX #9 N1/N2).
      const before = strong.slice(0, i).findLast(Boolean) ?? base;
      const after = strong.slice(i + 1).find(Boolean) ?? base;
      dir = before === after ? before : base;
    }
    const last = runs.at(-1);
    if (last && last.dir === dir) last.text += ` ${word}`;
    else runs.push({ dir, text: word });
  });
  return runs.map((r) => ({
    dir: r.dir,
    text: (r.dir === "rtl" ? visualRtl(shapeArabic(r.text)) : r.text).replace(/ /g, NBSP),
  }));
}
