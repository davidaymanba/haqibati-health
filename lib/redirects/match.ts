/**
 * Legacy-URL redirects (§9, WordPress → new site): pure matching, no I/O.
 *
 * Keys are normalized so the variants WordPress links come in all hit one row: percent-encoding
 * decoded (Arabic slugs arrive encoded), ASCII lower-cased, duplicate and trailing slashes
 * removed. A row may also match a path plus its query string (e.g. "/?p=123").
 */
export type RedirectRow = { id: string; fromPath: string; toPath: string; code: number };
export type RedirectTarget = { id: string; to: string; code: 301 | 302 | 307 | 308 };
export type RedirectTable = ReadonlyMap<string, RedirectTarget>;

const CODES = new Set([301, 302, 307, 308]);

function safeDecode(value: string): string {
  try {
    return decodeURIComponent(value);
  } catch {
    return value;
  }
}

/** Normalized lookup key for a path, optionally with its query string ("?a=1"). */
export function normalizeRedirectPath(path: string, search = ""): string {
  let p = safeDecode(path.trim()).replace(/\/{2,}/g, "/");
  if (!p.startsWith("/")) p = `/${p}`;
  if (p.length > 1) p = p.replace(/\/+$/, "");
  p = p.replace(/[A-Z]/g, (c) => c.toLowerCase());
  const q =
    search && search !== "?" ? safeDecode(search.startsWith("?") ? search : `?${search}`) : "";
  return p + q;
}

function splitQuery(value: string): [string, string] {
  const i = value.indexOf("?");
  return i === -1 ? [value, ""] : [value.slice(0, i), value.slice(i)];
}

/** Builds the lookup table, skipping rows that would redirect to themselves. */
export function buildRedirectTable(rows: readonly RedirectRow[]): RedirectTable {
  const table = new Map<string, RedirectTarget>();
  for (const row of rows) {
    const key = normalizeRedirectPath(...splitQuery(row.fromPath));
    const isAbsolute = /^https?:\/\//i.test(row.toPath);
    if (!isAbsolute && normalizeRedirectPath(...splitQuery(row.toPath)) === key) continue;
    const code = CODES.has(row.code) ? (row.code as RedirectTarget["code"]) : 301;
    table.set(key, { id: row.id, to: row.toPath, code });
  }
  return table;
}

/**
 * The redirect for a request, or null. An exact path+query row wins over a path-only row; for
 * a path-only match the incoming query string (UTM tags…) is carried over unless the target
 * sets its own.
 */
export function resolveRedirect(
  table: RedirectTable,
  pathname: string,
  search: string,
): RedirectTarget | null {
  if (table.size === 0) return null;
  const hasQuery = search !== "" && search !== "?";
  if (hasQuery) {
    const exact = table.get(normalizeRedirectPath(pathname, search));
    if (exact) return exact;
  }
  const hit = table.get(normalizeRedirectPath(pathname));
  if (!hit) return null;
  if (hasQuery && !hit.to.includes("?")) return { ...hit, to: hit.to + search };
  return hit;
}
