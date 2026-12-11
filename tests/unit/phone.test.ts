import { describe, expect, it } from "vitest";

import { normalizePhone } from "@/lib/validation/commerce";
import { safeNextPath } from "@/lib/validation/auth";

describe("normalizePhone", () => {
  it("normalizes Saudi mobile numbers to +9665XXXXXXXX", () => {
    for (const raw of [
      "0554889296",
      "554889296",
      "+966554889296",
      "00966554889296",
      "+966 55 488 9296",
      "٠٥٥٤٨٨٩٢٩٦",
    ]) {
      expect(normalizePhone(raw)).toBe("+966554889296");
    }
  });

  it("accepts international numbers with a + prefix", () => {
    expect(normalizePhone("+20 100 123 4567")).toBe("+201001234567");
    expect(normalizePhone("0044 7700 900123")).toBe("+447700900123");
  });

  it("rejects junk", () => {
    for (const raw of ["", "123", "0512", "abc", "+0123456"])
      expect(normalizePhone(raw)).toBeNull();
  });
});

describe("safeNextPath", () => {
  it("allows only known internal pages", () => {
    expect(safeNextPath("/checkout")).toBe("/checkout");
    expect(safeNextPath("/account/downloads")).toBe("/account/downloads");
    for (const bad of ["https://evil.test", "//evil.test", "/checkout?x=1", "/admin", null]) {
      expect(safeNextPath(bad)).toBe("/account");
    }
  });
});
