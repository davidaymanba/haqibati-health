import { expect, test } from "@playwright/test";

import { skipIntro, watchConsole } from "./helpers";

test.describe("home intro (§3.1)", () => {
  test("plays on a first visit, skips, sets the cookie and does not replay", async ({ page }) => {
    const problems = watchConsole(page);
    await page.goto("/ar");
    const html = page.locator("html");
    await expect(html).toHaveAttribute("data-intro", "play");
    await page.locator("[data-intro-skip]").click();
    await expect(html).toHaveAttribute("data-intro", "done");
    const cookies = await page.context().cookies();
    expect(cookies.find((c) => c.name === "hq_intro")?.value).toBe("1");

    await page.reload();
    await expect(html).not.toHaveAttribute("data-intro", "play");
    await expect(page.locator("h1")).toBeVisible();
    expect(problems).toEqual([]);
  });

  test("revives after enough compressions (keyboard)", async ({ page }) => {
    await page.goto("/en");
    await page.waitForFunction(() => document.documentElement.hasAttribute("data-intro-ready"));
    for (let i = 0; i < 8; i++) {
      await page.keyboard.press("Space");
      await page.waitForTimeout(450);
    }
    await expect(page.locator("html")).toHaveAttribute("data-intro", "done", { timeout: 10_000 });
    await expect(page.locator("#main")).toBeFocused();
  });

  test.describe("reduced motion", () => {
    test.use({ reducedMotion: "reduce" });
    test("never plays", async ({ page }) => {
      await page.goto("/ar");
      await expect(page.locator("html")).not.toHaveAttribute("data-intro", "play");
      await expect(page.locator("#intro")).toBeHidden();
      await expect(page.locator("h1")).toBeVisible();
    });
  });
});

test("CPR rhythm test works by keyboard and reports a result (§3.2)", async ({ page, baseURL }) => {
  test.slow();
  await skipIntro(page, baseURL as string);
  await page.goto("/en");
  // The test is lazy-loaded when its section nears the viewport.
  await page.locator("#cpr").scrollIntoViewIfNeeded();
  const chest = page.locator("#cpr button[aria-describedby='cpr-hint']");
  await expect(chest).toBeVisible({ timeout: 15_000 });
  await chest.focus();
  for (let i = 0; i < 30; i++) {
    await page.keyboard.press("Space");
    await page.waitForTimeout(530); // ≈ 113/min
  }
  const status = page.locator("#cpr [role='status'], #cpr [aria-live]").first();
  await expect(status).toContainText(/Your rate: 1[01]\d\/min/);
});

test("shop filters live in the URL and narrow the results", async ({ page }) => {
  await page.goto("/en/shop");
  // Next keeps hidden copies of route segments (React Activity): only count what is visible.
  const cards = page.locator("main [data-product-grid] > li").locator("visible=true");
  const form = page.getByRole("form", { name: "Filter products" });
  const all = await cards.count();
  await form.locator("select[name='family']").selectOption("aha");
  await form.locator("select[name='level']").selectOption("instructor");
  await form.locator("button[type='submit']").click();
  await expect(page).toHaveURL(/family=aha/);
  await expect(page).toHaveURL(/level=instructor/);
  await expect(form.locator("select[name='family']")).toHaveValue("aha");
  const filtered = await cards.count();
  expect(filtered).toBeGreaterThan(0);
  expect(filtered).toBeLessThan(all);
});

test("contact form validates, then submits", async ({ page }) => {
  // A fresh IP per run so the 5/hour rate limit never trips on repeated runs.
  await page.setExtraHTTPHeaders({
    "x-forwarded-for": `198.51.100.${Math.floor(Math.random() * 250)}`,
  });
  await page.goto("/en/contact");
  await page.locator("form button[type='submit']").click();
  await expect(page.locator("[aria-invalid='true']").first()).toBeVisible();

  await page.locator("input[name='name']").fill("E2E Test");
  await page.locator("input[name='email']").fill("e2e-contact@example.test");
  await page.locator("textarea[name='message']").fill("Automated test message, please ignore.");
  await page.locator("form button[type='submit']").click();
  await expect(page.locator("[role='status']")).toBeVisible();
});

test("legacy WordPress URLs redirect with 301 in one hop", async ({ request }) => {
  const res = await request.get("/product/bls-aha/", { maxRedirects: 0 });
  expect(res.status()).toBe(301);
  expect(res.headers().location).toMatch(/\/ar\/shop\/bls-aha$/);
  const slash = await request.get("/en/shop/", { maxRedirects: 0 });
  expect(slash.status()).toBe(308);
});
