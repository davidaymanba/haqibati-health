import { expect, test } from "@playwright/test";

import { LOCALES, PUBLIC_PAGES, skipIntro, watchConsole } from "./helpers";

/** §14 Phase 3 "done when": every page works in both languages. */
for (const locale of LOCALES) {
  for (const path of PUBLIC_PAGES) {
    const url = `/${locale}${path}`;
    test(`smoke ${url}`, async ({ page, baseURL }) => {
      await skipIntro(page, baseURL as string);
      const problems = watchConsole(page);

      const res = await page.goto(url);
      expect(res?.status()).toBe(200);
      await page.waitForLoadState("networkidle");

      const html = page.locator("html");
      await expect(html).toHaveAttribute("lang", locale);
      await expect(html).toHaveAttribute("dir", locale === "ar" ? "rtl" : "ltr");
      await expect(page.locator("h1")).toHaveCount(1);
      await expect(page.locator("h1")).toBeVisible();
      await expect(page).toHaveTitle(/.+/);
      expect(problems).toEqual([]);
    });
  }
}

test("unknown product and legal pages are not found and not indexed", async ({ page }) => {
  for (const url of ["/ar/shop/no-such-product", "/en/legal/no-such-page", "/ar/rhythm/9999"]) {
    await page.goto(url);
    // A notFound() streamed inside Suspense also repeats the tag in <body>; both say noindex.
    await expect(page.locator('meta[name="robots"]').first()).toHaveAttribute("content", /noindex/);
  }
});

test("indexable pages carry canonical + hreflang; utility pages are noindex", async ({ page }) => {
  await page.goto("/en/shop");
  await expect(page.locator('link[rel="canonical"]')).toHaveAttribute("href", /\/en\/shop$/);
  await expect(page.locator('link[hreflang="ar"]')).toHaveAttribute("href", /\/ar\/shop$/);
  await expect(page.locator('link[hreflang="x-default"]')).toHaveAttribute("href", /\/ar\/shop$/);
  await page.goto("/ar/cart");
  await expect(page.locator('meta[name="robots"]')).toHaveAttribute("content", /noindex/);
});

test("sitemap, robots and health respond", async ({ request }) => {
  const sitemap = await request.get("/sitemap.xml");
  expect(sitemap.ok()).toBe(true);
  expect(await sitemap.text()).toContain("/en/shop/bls-sha-questions");
  expect((await request.get("/robots.txt")).ok()).toBe(true);
  const health = await request.get("/api/health");
  expect(await health.json()).toEqual({ status: "ok", db: "ok" });
});

test("OG images render as PNG", async ({ page, request }) => {
  for (const url of ["/ar", "/en/shop/bls-sha-questions", "/ar/rhythm/110"]) {
    await page.goto(url);
    const src = await page.locator('meta[property="og:image"]').getAttribute("content");
    const img = await request.get(src as string);
    expect(img.headers()["content-type"]).toBe("image/png");
  }
});

test.describe("small phones (320px)", () => {
  test.use({ viewport: { width: 320, height: 640 }, isMobile: true, hasTouch: true });
  for (const url of ["/ar", "/en", "/ar/shop", "/en/shop/bls-instructor-aha", "/ar/contact"]) {
    test(`no horizontal overflow ${url}`, async ({ page, baseURL }) => {
      await skipIntro(page, baseURL as string);
      await page.goto(url);
      await page.waitForLoadState("networkidle");
      const { scroll, client } = await page.evaluate(() => ({
        scroll: document.documentElement.scrollWidth,
        client: document.documentElement.clientWidth,
      }));
      expect(scroll).toBeLessThanOrEqual(client);
    });
  }
});
