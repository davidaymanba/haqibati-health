import { describe, expect, it } from "vitest";

import { rateLimit } from "@/lib/rate-limit";

describe("rateLimit (MySQL fixed window)", () => {
  it("allows up to the limit, blocks after, and resets when the window expires", async () => {
    const key = `test:${crypto.randomUUID()}`;
    const opts = { limit: 2, windowMs: 1000 };
    const t0 = 1_700_000_000_000;
    expect(await rateLimit(key, opts, t0)).toEqual({ ok: true, count: 1 });
    expect(await rateLimit(key, opts, t0 + 10)).toEqual({ ok: true, count: 2 });
    expect(await rateLimit(key, opts, t0 + 20)).toEqual({ ok: false, count: 3 });
    // Window expired: starts over.
    expect(await rateLimit(key, opts, t0 + 2000)).toEqual({ ok: true, count: 1 });
  });
});
