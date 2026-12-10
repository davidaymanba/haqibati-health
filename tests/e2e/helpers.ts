import type { Page } from "@playwright/test";

export const LOCALES = ["ar", "en"] as const;

/** Every public page (§5), without the locale prefix. */
export const PUBLIC_PAGES = [
  "",
  "/shop",
  "/shop/bls-sha-questions",
  "/shop/bls-instructor-aha",
  "/questions",
  "/heartcode",
  "/trainers",
  "/jadah",
  "/consultation",
  "/quiz/bls",
  "/about",
  "/contact",
  "/legal/terms",
  "/legal/privacy",
  "/legal/refund",
  "/cart",
  "/checkout",
  "/checkout/success",
  "/checkout/failed",
  "/auth/sign-in",
  "/auth/sign-up",
  "/rhythm/110",
] as const;

/** Skips the home intro, as a returning visitor would (cookie set by the intro). */
export async function skipIntro(page: Page, baseURL: string) {
  await page.context().addCookies([{ name: "hq_intro", value: "1", url: baseURL }]);
}

/** Collects console errors/warnings and page errors; returns the live list. */
export function watchConsole(page: Page): string[] {
  const problems: string[] = [];
  page.on("console", (msg) => {
    if (msg.type() === "error" || msg.type() === "warning")
      problems.push(`${msg.type()}: ${msg.text()}`);
  });
  page.on("pageerror", (err) => problems.push(`pageerror: ${err.message}`));
  return problems;
}
