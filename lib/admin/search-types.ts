/** One command-palette search result (app/api/admin/search). */
export type SearchHit = {
  kind: "product" | "order" | "customer";
  title: string;
  subtitle?: string;
  href: string;
};
