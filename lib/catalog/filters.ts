import { z } from "zod";

import { CATEGORY_FAMILIES, PRODUCT_LEVELS } from "@/db/schema/catalog";

export const SHOP_SORTS = ["featured", "price-asc", "price-desc", "newest"] as const;

/**
 * /shop filters, read from the URL. Invalid values are dropped rather than erroring,
 * so a hand-edited or stale link still shows the shop.
 */
export const shopFiltersSchema = z.object({
  family: z.enum(CATEGORY_FAMILIES).optional().catch(undefined),
  level: z.enum(PRODUCT_LEVELS).optional().catch(undefined),
  q: z
    .string()
    .trim()
    .max(80)
    .optional()
    .catch(undefined)
    .transform((v) => (v ? v : undefined)),
  sort: z.enum(SHOP_SORTS).optional().catch(undefined),
});

export type ShopFilters = Partial<z.infer<typeof shopFiltersSchema>>;

/** Next's searchParams values can be string | string[]: keep the first. */
export function parseShopFilters(
  params: Record<string, string | string[] | undefined>,
): ShopFilters {
  const first = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);
  return shopFiltersSchema.parse({
    family: first(params.family),
    level: first(params.level),
    q: first(params.q),
    sort: first(params.sort),
  });
}

/** Escapes LIKE wildcards so a search for "100%" matches literally. */
export function likePattern(q: string): string {
  return `%${q.replace(/[\\%_]/g, (c) => `\\${c}`)}%`;
}
