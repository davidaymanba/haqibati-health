/**
 * ECG waveform geometry (pure, no DOM).
 *
 * One beat is a fixed list of points in normalised space: x ∈ [0, 1] across the beat,
 * y ∈ [-1, 1] with +1 = up. Flat and beating variants share exactly the same points
 * (only y differs), so MorphSVG morphs between them point-for-point.
 */

type Point = readonly [x: number, y: number];

/** P wave, QRS complex, T wave. Stylised, not clinical. */
const BEAT: readonly Point[] = [
  [0, 0],
  [0.1, 0],
  [0.14, 0.12],
  [0.18, 0],
  [0.26, 0],
  [0.285, -0.14],
  [0.31, 1],
  [0.34, -0.38],
  [0.37, 0],
  [0.5, 0],
  [0.56, 0.24],
  [0.62, 0],
  [1, 0],
];

export const POINTS_PER_BEAT = BEAT.length;

export type EcgOptions = {
  /** Number of beats across the width. */
  beats?: number;
  /** viewBox width per beat. */
  beatWidth?: number;
  /** viewBox height. Baseline sits in the middle. */
  height?: number;
  /** 0–1: share of half the height the R peak reaches. */
  amplitude?: number;
  /** Which beats are "alive" (default: all). Flat beats keep their points at the baseline. */
  alive?: (index: number) => boolean;
};

function round(n: number) {
  return Math.round(n * 100) / 100;
}

/** SVG path data for a strip of beats. */
export function ecgPath({
  beats = 1,
  beatWidth = 100,
  height = 100,
  amplitude = 0.8,
  alive = () => true,
}: EcgOptions = {}): string {
  const mid = height / 2;
  const reach = (height / 2) * amplitude;
  const parts: string[] = [];
  for (let b = 0; b < beats; b++) {
    const isAlive = alive(b);
    BEAT.forEach(([x, y], i) => {
      // Skip the shared point between consecutive beats.
      if (b > 0 && i === 0) return;
      const px = round((b + x) * beatWidth);
      const py = round(mid - (isAlive ? y : 0) * reach);
      parts.push(`${parts.length === 0 ? "M" : "L"}${px} ${py}`);
    });
  }
  return parts.join(" ");
}

/** Same geometry as ecgPath, all at the baseline: the flatline. */
export function flatPath(options: Omit<EcgOptions, "alive"> = {}): string {
  return ecgPath({ ...options, alive: () => false });
}

/** Number of commands in a path produced by ecgPath (for tests and morph checks). */
export function countPoints(path: string): number {
  return (path.match(/[ML]/g) ?? []).length;
}
