import { gzipSync } from "node:zlib";

import { expect, test } from "@playwright/test";

/**
 * PROJECT_BRIEF §11: initial JS for home ≤ ~200 KB gzip, excluding the deferred intro chunk.
 * "Initial" = the <script src> tags in the server HTML. Lazy chunks (GSAP, Lenis, the intro)
 * are loaded with import() and are not counted. noModule polyfills are skipped by modern
 * browsers, so they are not counted either.
 */
const BUDGET_KB = 200;

for (const locale of ["ar", "en"] as const) {
  test(`/${locale} initial JS stays within ${BUDGET_KB} KB gzip`, async ({ request }) => {
    const html = await (await request.get(`/${locale}`)).text();
    const srcs = [...html.matchAll(/<script\b[^>]*\bsrc="([^"]+\.js)"[^>]*>/g)]
      .filter((m) => !/\bnoModule\b/i.test(m[0]))
      .map((m) => m[1]!);
    expect(srcs.length).toBeGreaterThan(0);

    let bytes = 0;
    for (const src of new Set(srcs)) {
      const body = await (await request.get(src)).body();
      bytes += gzipSync(body).length;
    }
    const kb = bytes / 1024;
    console.log(`/${locale}: ${srcs.length} scripts, ${kb.toFixed(1)} KB gzip`);
    expect(kb).toBeLessThanOrEqual(BUDGET_KB);
  });
}
