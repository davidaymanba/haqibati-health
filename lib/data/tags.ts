/**
 * Cache tags for `'use cache'` data. Admin mutations (Phase 5) call revalidateTag/updateTag
 * with these. Note: the default cache is in-memory per process; with several PM2 workers
 * (Phase 7) configure a shared `cacheHandlers` or run one instance.
 */
export const TAGS = {
  catalog: "catalog",
  product: (slug: string) => `product:${slug}`,
  settings: "settings",
  content: "content",
  testimonials: "testimonials",
  faqs: "faqs",
  quiz: "quiz",
} as const;
