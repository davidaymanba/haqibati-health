import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

import { skipIntro } from "./helpers";

const PAGES = [
  "/ar",
  "/en",
  "/ar/shop",
  "/en/shop/bls-instructor-aha",
  "/ar/consultation",
  "/ar/quiz/bls",
  "/en/contact",
  "/ar/about",
];

for (const url of PAGES) {
  test(`axe ${url}`, async ({ page, baseURL }) => {
    await skipIntro(page, baseURL as string);
    await page.goto(url);
    await page.waitForLoadState("networkidle");
    const { violations } = await new AxeBuilder({ page })
      .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"])
      .analyze();
    const summary = violations.map(
      (v) => `${v.impact} ${v.id}: ${v.help} (${v.nodes.length}) ${v.nodes[0]?.target.join(" ")}`,
    );
    expect(summary).toEqual([]);
  });
}
