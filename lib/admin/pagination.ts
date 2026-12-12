import { z } from "zod";

export const PAGE_SIZE = 25;

/** Shared list params from the URL (?q=&page=). Bad values fall back instead of erroring. */
export const listParamsSchema = z.object({
  q: z
    .string()
    .trim()
    .max(200)
    .optional()
    .catch(undefined)
    .transform((v) => v || undefined),
  page: z.coerce.number().int().min(1).max(10_000).catch(1).default(1),
});

export type ListParams = z.infer<typeof listParamsSchema>;

type Raw = Record<string, string | string[] | undefined>;

/** First value of each search param, so `?q=a&q=b` cannot break parsing. */
export function firstValues(raw: Raw): Record<string, string | undefined> {
  return Object.fromEntries(Object.entries(raw).map(([k, v]) => [k, Array.isArray(v) ? v[0] : v]));
}

export function parseList<S extends z.ZodObject>(raw: Raw, extra?: S) {
  const values = firstValues(raw);
  const base = listParamsSchema.parse(values);
  const rest = extra ? extra.parse(values) : {};
  return { ...base, ...(rest as z.output<S>), offset: (base.page - 1) * PAGE_SIZE };
}

/** `%term%` for LIKE, with the LIKE wildcards in the term escaped. */
export function likeTerm(q: string): string {
  return `%${q.replace(/[\\%_]/g, (c) => `\\${c}`)}%`;
}

export function pageCount(total: number): number {
  return Math.max(1, Math.ceil(total / PAGE_SIZE));
}
