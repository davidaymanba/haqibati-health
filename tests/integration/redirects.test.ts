import { inArray } from "drizzle-orm";
import { NextRequest } from "next/server";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { db } from "@/db";
import { redirects } from "@/db/schema";
import { invalidateRedirects } from "@/lib/redirects/store";
import proxy from "@/proxy";

const ids = [crypto.randomUUID(), crypto.randomUUID()];
const tag = ids[0]?.slice(0, 8) ?? "x";

const call = (path: string) => proxy(new NextRequest(new URL(path, "http://localhost:3002")));

describe("proxy: legacy redirects (DB-backed)", () => {
  beforeAll(async () => {
    await db.insert(redirects).values([
      { id: ids[0] as string, fromPath: `/test-${tag}/old-page/`, toPath: "/ar/about" },
      { id: ids[1] as string, fromPath: `/test-${tag}/moved`, toPath: "/en/shop", code: 302 },
    ]);
    invalidateRedirects();
  });
  afterAll(async () => {
    await db.delete(redirects).where(inArray(redirects.id, ids));
  });

  it("redirects a WordPress URL in one hop, with its status code", async () => {
    const res = await call(`/test-${tag}/old-page/`);
    expect(res.status).toBe(301);
    expect(res.headers.get("location")).toBe("http://localhost:3002/ar/about");

    const moved = await call(`/test-${tag}/moved?utm_source=x`);
    expect(moved.status).toBe(302);
    expect(moved.headers.get("location")).toBe("http://localhost:3002/en/shop?utm_source=x");
  });

  it("removes trailing slashes on other paths with a 308", async () => {
    const res = await call("/ar/shop/");
    expect(res.status).toBe(308);
    expect(res.headers.get("location")).toBe("http://localhost:3002/ar/shop");
  });

  it("leaves unknown files alone and hands pages to next-intl", async () => {
    const file = await call("/favicon.ico");
    expect(file.headers.get("location")).toBeNull();
    const page = await call("/nothing-here");
    expect(page.headers.get("location")).toBe("http://localhost:3002/ar/nothing-here");
  });

  it("guards admin pages before any redirect lookup", async () => {
    const res = await call("/admin/products");
    expect(res.headers.get("location")).toBe("http://localhost:3002/admin/login");
  });
});
