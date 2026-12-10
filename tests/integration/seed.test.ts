import { describe, expect, it } from "vitest";

import { db } from "@/db";
import { products } from "@/db/schema";
import { seed } from "@/db/seed/run";

describe("seed", () => {
  it("is idempotent and creates the §13 catalogue without discounts", async () => {
    const first = await seed(db);
    const second = await seed(db);
    expect(first).toEqual({ categories: 6, products: 30, redirects: 48 });
    expect(second).toEqual(first);

    const rows = await db.select().from(products);
    expect(rows.every((p) => p.salePrice === null)).toBe(true);
    expect(rows.every((p) => Number.isInteger(p.regularPrice))).toBe(true);
    expect(rows.find((p) => p.slug === "pals-instructor-sha")?.regularPrice).toBe(87400);
    expect(rows.find((p) => p.slug === "bls-free-quiz")?.regularPrice).toBe(0);
  });
});
