/**
 * Arabic contextual shaping into Presentation Forms-B, for Satori (next/og) only.
 *
 * Satori shapes Arabic when drawing but measures words by their unjoined glyphs, so boxes come
 * out too wide and RTL text drifts away from its edge. Feeding it pre-joined presentation
 * forms makes the measured width equal the drawn width. The table is generated from Unicode
 * data (decompositions of U+FE70–U+FEFC): [isolated, final, initial, medial], 0 = no form.
 */
const FORMS = new Map<number, readonly [number, number, number, number]>([
  [0x0621, [0xfe80, 0, 0, 0]],
  [0x0622, [0xfe81, 0xfe82, 0, 0]],
  [0x0623, [0xfe83, 0xfe84, 0, 0]],
  [0x0624, [0xfe85, 0xfe86, 0, 0]],
  [0x0625, [0xfe87, 0xfe88, 0, 0]],
  [0x0626, [0xfe89, 0xfe8a, 0xfe8b, 0xfe8c]],
  [0x0627, [0xfe8d, 0xfe8e, 0, 0]],
  [0x0628, [0xfe8f, 0xfe90, 0xfe91, 0xfe92]],
  [0x0629, [0xfe93, 0xfe94, 0, 0]],
  [0x062a, [0xfe95, 0xfe96, 0xfe97, 0xfe98]],
  [0x062b, [0xfe99, 0xfe9a, 0xfe9b, 0xfe9c]],
  [0x062c, [0xfe9d, 0xfe9e, 0xfe9f, 0xfea0]],
  [0x062d, [0xfea1, 0xfea2, 0xfea3, 0xfea4]],
  [0x062e, [0xfea5, 0xfea6, 0xfea7, 0xfea8]],
  [0x062f, [0xfea9, 0xfeaa, 0, 0]],
  [0x0630, [0xfeab, 0xfeac, 0, 0]],
  [0x0631, [0xfead, 0xfeae, 0, 0]],
  [0x0632, [0xfeaf, 0xfeb0, 0, 0]],
  [0x0633, [0xfeb1, 0xfeb2, 0xfeb3, 0xfeb4]],
  [0x0634, [0xfeb5, 0xfeb6, 0xfeb7, 0xfeb8]],
  [0x0635, [0xfeb9, 0xfeba, 0xfebb, 0xfebc]],
  [0x0636, [0xfebd, 0xfebe, 0xfebf, 0xfec0]],
  [0x0637, [0xfec1, 0xfec2, 0xfec3, 0xfec4]],
  [0x0638, [0xfec5, 0xfec6, 0xfec7, 0xfec8]],
  [0x0639, [0xfec9, 0xfeca, 0xfecb, 0xfecc]],
  [0x063a, [0xfecd, 0xfece, 0xfecf, 0xfed0]],
  [0x0641, [0xfed1, 0xfed2, 0xfed3, 0xfed4]],
  [0x0642, [0xfed5, 0xfed6, 0xfed7, 0xfed8]],
  [0x0643, [0xfed9, 0xfeda, 0xfedb, 0xfedc]],
  [0x0644, [0xfedd, 0xfede, 0xfedf, 0xfee0]],
  [0x0645, [0xfee1, 0xfee2, 0xfee3, 0xfee4]],
  [0x0646, [0xfee5, 0xfee6, 0xfee7, 0xfee8]],
  [0x0647, [0xfee9, 0xfeea, 0xfeeb, 0xfeec]],
  [0x0648, [0xfeed, 0xfeee, 0, 0]],
  [0x0649, [0xfeef, 0xfef0, 0, 0]],
  [0x064a, [0xfef1, 0xfef2, 0xfef3, 0xfef4]],
]);

/** Lam + alef ligatures: alef variant → [isolated, final]. */
const LAM_ALEF = new Map<number, readonly [number, number]>([
  [0x0622, [0xfef5, 0xfef6]],
  [0x0623, [0xfef7, 0xfef8]],
  [0x0625, [0xfef9, 0xfefa]],
  [0x0627, [0xfefb, 0xfefc]],
]);

const TATWEEL = 0x0640;
const LAM = 0x0644;

/** Harakat and other combining marks: transparent to joining, kept in place. */
function isTransparent(cp: number): boolean {
  return (cp >= 0x064b && cp <= 0x065f) || cp === 0x0670;
}

/** Joins to the following letter (dual-joining letters and tatweel). */
function joinsForward(cp: number | undefined): boolean {
  if (cp === undefined) return false;
  if (cp === TATWEEL) return true;
  const f = FORMS.get(cp);
  return !!f && f[2] !== 0;
}

/** Can take a joining stroke from the preceding letter. */
function joinsBackward(cp: number | undefined): boolean {
  return cp !== undefined && (cp === TATWEEL || FORMS.has(cp));
}

/** Contextual forms for a logical-order Arabic string. Non-Arabic characters pass through. */
export function shapeArabic(text: string): string {
  const cps = Array.from(text, (c) => c.codePointAt(0) as number);
  const neighbour = (from: number, step: 1 | -1): number | undefined => {
    for (let j = from + step; j >= 0 && j < cps.length; j += step) {
      if (!isTransparent(cps[j] as number)) return cps[j];
    }
    return undefined;
  };
  const nextIndex = (from: number): number => {
    let j = from + 1;
    while (j < cps.length && isTransparent(cps[j] as number)) j++;
    return j;
  };

  let out = "";
  for (let i = 0; i < cps.length; i++) {
    const cp = cps[i] as number;
    const forms = FORMS.get(cp);
    if (!forms) {
      out += String.fromCodePoint(cp);
      continue;
    }
    const prev = neighbour(i, -1);
    const linkedBefore = joinsForward(prev);

    if (cp === LAM) {
      const j = nextIndex(i);
      const lig = LAM_ALEF.get(cps[j] as number);
      if (lig) {
        out += String.fromCodePoint(linkedBefore ? lig[1] : lig[0]);
        // Marks between lam and alef stay, after the ligature.
        for (let k = i + 1; k < j; k++) out += String.fromCodePoint(cps[k] as number);
        i = j;
        continue;
      }
    }

    const linkedAfter = forms[2] !== 0 && joinsBackward(neighbour(i, 1));
    let form: number;
    if (linkedBefore && linkedAfter) form = forms[3] || forms[1];
    else if (linkedBefore) form = forms[1];
    else if (linkedAfter) form = forms[2];
    else form = forms[0];
    out += String.fromCodePoint(form || cp);
  }
  return out;
}
