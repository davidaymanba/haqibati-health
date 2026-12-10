import { describe, expect, it } from "vitest";

import { buildRedirectTable, normalizeRedirectPath, resolveRedirect } from "@/lib/redirects/match";

const row = (fromPath: string, toPath: string, code = 301) => ({
  id: `${fromPath}->${toPath}`,
  fromPath,
  toPath,
  code,
});

describe("normalizeRedirectPath", () => {
  it("strips trailing and duplicate slashes, lower-cases ASCII", () => {
    expect(normalizeRedirectPath("/Product//BLS-aha/")).toBe("/product/bls-aha");
    expect(normalizeRedirectPath("/")).toBe("/");
    expect(normalizeRedirectPath("shop")).toBe("/shop");
  });
  it("decodes percent-encoded Arabic slugs", () => {
    expect(normalizeRedirectPath(`/${encodeURIComponent("جادة")}/`)).toBe("/جادة");
  });
  it("keeps malformed encodings as-is instead of throwing", () => {
    expect(normalizeRedirectPath("/a%E0%A4%A")).toBe("/a%e0%a4%a");
  });
  it("appends the query string when given", () => {
    expect(normalizeRedirectPath("/index.php", "?p=12")).toBe("/index.php?p=12");
    expect(normalizeRedirectPath("/index.php", "?")).toBe("/index.php");
  });
});

describe("resolveRedirect", () => {
  const table = buildRedirectTable([
    row("/product/bls-aha/", "/ar/shop/bls-aha"),
    row("/product-category/جادة/", "/ar/jadah"),
    row("/index.php?p=12", "/ar/about"),
    row("/index.php", "/ar"),
    row("/old", "/ar/shop?family=aha", 302),
    row("/loop/", "/loop"),
    row("/weird", "/ar", 200),
    row("/external", "https://example.com/x"),
  ]);

  it("matches WordPress variants of a path", () => {
    for (const p of ["/product/bls-aha/", "/product/bls-aha", "/PRODUCT/BLS-AHA"]) {
      expect(resolveRedirect(table, p, "")?.to).toBe("/ar/shop/bls-aha");
    }
    const encoded = `/product-category/${encodeURIComponent("جادة")}/`;
    expect(resolveRedirect(table, encoded, "")?.to).toBe("/ar/jadah");
  });
  it("prefers an exact path+query row and otherwise carries the query over", () => {
    expect(resolveRedirect(table, "/index.php", "?p=12")?.to).toBe("/ar/about");
    expect(resolveRedirect(table, "/index.php", "?p=13")?.to).toBe("/ar?p=13");
    expect(resolveRedirect(table, "/product/bls-aha/", "?utm_source=x")?.to).toBe(
      "/ar/shop/bls-aha?utm_source=x",
    );
  });
  it("does not add a query to a target that has its own", () => {
    expect(resolveRedirect(table, "/old", "?utm=1")).toMatchObject({
      to: "/ar/shop?family=aha",
      code: 302,
    });
  });
  it("skips self-redirects and coerces invalid codes to 301", () => {
    expect(resolveRedirect(table, "/loop", "")).toBeNull();
    expect(resolveRedirect(table, "/weird", "")?.code).toBe(301);
  });
  it("supports absolute targets and returns null for unknown paths", () => {
    expect(resolveRedirect(table, "/external/", "")?.to).toBe("https://example.com/x");
    expect(resolveRedirect(table, "/ar/shop", "")).toBeNull();
    expect(resolveRedirect(new Map(), "/product/bls-aha", "")).toBeNull();
  });
});
