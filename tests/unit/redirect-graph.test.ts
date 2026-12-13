import { describe, expect, it } from "vitest";

import { planRedirect } from "@/lib/redirects/graph";

const row = (id: string, fromPath: string, toPath: string) => ({ id, fromPath, toPath, code: 301 });

describe("planRedirect", () => {
  const rows = [
    row("a", "/old", "/new"),
    row("b", "/older", "/old-2"),
    row("c", "/x", "https://ex.test/"),
  ];

  it("refuses a redirect to itself, including spelling variants", () => {
    expect(planRedirect(rows, { fromPath: "/Page/", toPath: "/page" })).toEqual({
      ok: false,
      error: "self",
    });
  });

  it("refuses a loop through existing redirects", () => {
    // /new → /old would close /old → /new → /old.
    expect(planRedirect(rows, { fromPath: "/new", toPath: "/old" })).toEqual({
      ok: false,
      error: "loop",
    });
  });

  it("refuses a source that already exists (normalized)", () => {
    expect(planRedirect(rows, { fromPath: "/OLD/", toPath: "/elsewhere" })).toEqual({
      ok: false,
      error: "taken",
    });
  });

  it("allows editing a row onto its own source", () => {
    expect(planRedirect(rows, { id: "a", fromPath: "/old", toPath: "/newer" })).toEqual({
      ok: true,
      toPath: "/newer",
      repoint: [],
    });
  });

  it("flattens a chain to the final destination", () => {
    expect(planRedirect(rows, { fromPath: "/legacy", toPath: "/old" })).toEqual({
      ok: true,
      toPath: "/new",
      repoint: [],
    });
  });

  it("re-points redirects that targeted the new source", () => {
    // /older → /old-2; adding /old-2 → /final makes /older point straight to /final.
    expect(planRedirect(rows, { fromPath: "/old-2", toPath: "/final" })).toEqual({
      ok: true,
      toPath: "/final",
      repoint: ["b"],
    });
  });

  it("stops at absolute URLs", () => {
    expect(planRedirect(rows, { fromPath: "/y", toPath: "https://ex.test/old" })).toMatchObject({
      ok: true,
      toPath: "https://ex.test/old",
    });
  });
});
