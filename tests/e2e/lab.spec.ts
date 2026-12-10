import { expect, test, type Page } from "@playwright/test";

declare global {
  interface Window {
    __motionDebug?: { triggers: () => number; lenis: () => boolean };
  }
}

function collectErrors(page: Page) {
  const errors: string[] = [];
  page.on("console", (msg) => {
    if (msg.type() === "error" || msg.type() === "warning") errors.push(msg.text());
  });
  page.on("pageerror", (err) => errors.push(err.message));
  return errors;
}

for (const [locale, dir] of [
  ["ar", "rtl"],
  ["en", "ltr"],
] as const) {
  test(`/${locale}/lab renders without console errors (${dir})`, async ({ page }) => {
    const errors = collectErrors(page);
    await page.goto(`/${locale}/lab`);
    await expect(page.locator("html")).toHaveAttribute("dir", dir);
    await expect(page.locator("h1")).toBeVisible();
    await page.waitForFunction(() => window.__motionDebug !== undefined);
    // Scroll through the whole page so every ScrollTrigger fires once.
    await page.mouse.wheel(0, 20_000);
    await page.waitForTimeout(1_500);
    expect(errors).toEqual([]);
  });
}

test("the ECG is mirrored in Arabic only", async ({ page }) => {
  // Tailwind 4 mirrors with the individual `scale` property, not `transform`.
  const scaleOf = () =>
    page.locator('svg[data-ecg-mode="beating"]').evaluate((el) => getComputedStyle(el).scale);
  await page.goto("/ar/lab");
  expect(await scaleOf()).toMatch(/^-1\b/);
  await page.goto("/en/lab");
  expect(await scaleOf()).not.toMatch(/^-1\b/);
});

test("Flatline.compress turns the flat line into a beat", async ({ page }) => {
  await page.goto("/en/lab");
  const path = page.locator("[data-flatline]");
  const flat = await path.getAttribute("d");
  await page.getByTestId("compress").click();
  await expect(page.getByTestId("compress-count")).toHaveText("1");
  await expect.poll(() => path.getAttribute("d")).not.toBe(flat);
});

test("the scroll ECG draws as the thread scrolls", async ({ page }) => {
  await page.goto("/en/lab");
  const base = page.locator('svg[data-ecg-mode="scroll"] path').first();
  const clipOf = () => base.evaluate((el) => (el as SVGPathElement).style.clipPath);
  await expect.poll(clipOf).toContain("100%"); // hidden before the thread is reached
  await page.locator("#lab-thread").scrollIntoViewIfNeeded();
  await page.mouse.wheel(0, 1_500);
  await expect.poll(clipOf).not.toMatch(/inset\(-50% 100%/);
});

test("ScrollTriggers are cleaned up after leaving the lab", async ({ page }) => {
  const triggers = () => page.evaluate(() => window.__motionDebug?.triggers() ?? -1);
  // Baseline: the destination's own triggers on a fresh load (pages may have scroll effects).
  await page.goto("/en/contact");
  await page.waitForFunction(() => window.__motionDebug !== undefined);
  await page.waitForTimeout(500);
  const baseline = await triggers();

  await page.goto("/en/lab");
  await page.waitForFunction((min) => (window.__motionDebug?.triggers() ?? 0) > min, baseline);
  await page.locator("a[href='/en/contact']").first().click();
  await expect(page).toHaveURL(/\/en\/contact$/);
  await expect.poll(triggers).toBe(baseline);
});

test.describe("prefers-reduced-motion: reduce", () => {
  test.use({ reducedMotion: "reduce" });

  test("no smooth scroll, no hidden content, static ECG", async ({ page }) => {
    const errors = collectErrors(page);
    await page.goto("/ar/lab");
    await page.waitForFunction(() => window.__motionDebug !== undefined);
    expect(await page.evaluate(() => window.__motionDebug?.lenis())).toBe(false);

    // Everything Reveal wraps is visible straight away, with no transform left over.
    for (const el of await page.locator("[data-reveal]").all()) {
      await el.scrollIntoViewIfNeeded();
      await expect(el).toBeVisible();
      expect(await el.evaluate((node) => getComputedStyle(node).opacity)).toBe("1");
    }
    // Only the base ECG path is drawn, fully opaque.
    const base = page.locator('svg[data-ecg-mode="beating"] path').first();
    expect(await base.evaluate((node) => getComputedStyle(node).opacity)).toBe("1");
    expect(errors).toEqual([]);
  });
});
