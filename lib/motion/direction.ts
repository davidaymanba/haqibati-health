export type Direction = "rtl" | "ltr";

/**
 * Mirrors a horizontal offset for the reading direction (§3.7).
 * "Forward" (+n) moves towards the end of the line: right in LTR, left in RTL.
 */
export function dirX(dir: Direction, n: number): number {
  return dir === "rtl" ? -n : n;
}
