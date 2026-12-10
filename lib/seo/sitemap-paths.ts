import { LEGAL_PAGES } from "@/lib/site/nav";

/** Indexable static pages (§9). Utility pages (cart, checkout, auth, account, lab) are excluded. */
export const STATIC_SITEMAP_PATHS = [
  "/",
  "/shop",
  "/questions",
  "/heartcode",
  "/trainers",
  "/jadah",
  "/consultation",
  "/quiz/bls",
  "/about",
  "/contact",
  ...LEGAL_PAGES.map((page) => `/legal/${page}`),
] as const;

/** Paths robots.txt keeps crawlers out of (both locales). */
export const ROBOTS_DISALLOW = [
  "/admin",
  "/api/",
  ...["ar", "en"].flatMap((l) =>
    ["account", "checkout", "cart", "lab", "auth", "rhythm"].map((p) => `/${l}/${p}`),
  ),
];
