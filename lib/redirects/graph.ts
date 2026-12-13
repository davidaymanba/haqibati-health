import { normalizeRedirectPath, type RedirectRow } from "./match";

/**
 * Redirect integrity for the admin (pure). A new or edited redirect must not point at itself
 * or close a loop (A → B → A), and should not create chains (A → B → C costs crawlers a hop):
 * its target is resolved to the final destination, and rows that pointed at its source are
 * re-pointed to that destination.
 */

const MAX_HOPS = 20;

function splitQuery(value: string): [string, string] {
  const i = value.indexOf("?");
  return i === -1 ? [value, ""] : [value.slice(0, i), value.slice(i)];
}

export function redirectKey(path: string): string {
  return normalizeRedirectPath(...splitQuery(path));
}

export function isAbsoluteUrl(path: string): boolean {
  return /^https?:\/\//i.test(path);
}

export type RedirectPlan =
  { ok: true; toPath: string; repoint: string[] } | { ok: false; error: "self" | "loop" | "taken" };

/**
 * Checks `{ fromPath, toPath }` against the existing rows (excluding `id`, the row being
 * edited). Returns the flattened target and the ids of rows to re-point to it.
 */
export function planRedirect(
  rows: readonly RedirectRow[],
  input: { id?: string; fromPath: string; toPath: string },
): RedirectPlan {
  const others = rows.filter((r) => r.id !== input.id);
  const fromKey = redirectKey(input.fromPath);
  if (others.some((r) => redirectKey(r.fromPath) === fromKey)) return { ok: false, error: "taken" };

  const byFrom = new Map(others.map((r) => [redirectKey(r.fromPath), r]));
  let target = input.toPath;
  for (let hop = 0; hop <= MAX_HOPS; hop++) {
    if (isAbsoluteUrl(target)) break;
    const key = redirectKey(target);
    if (key === fromKey) return { ok: false, error: hop === 0 ? "self" : "loop" };
    const next = byFrom.get(key);
    if (!next) break;
    if (hop === MAX_HOPS) return { ok: false, error: "loop" };
    target = next.toPath;
  }

  const repoint = others
    .filter((r) => !isAbsoluteUrl(r.toPath) && redirectKey(r.toPath) === fromKey)
    .map((r) => r.id);
  return { ok: true, toPath: target, repoint };
}
