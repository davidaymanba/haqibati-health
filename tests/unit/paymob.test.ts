import { describe, expect, it } from "vitest";

import { splitName } from "@/lib/paymob/client";
import { processedHmacString, responseHmacString, signHmac, verifyHmac } from "@/lib/paymob/hmac";

// The sample transaction from Paymob's "HMAC Transaction Callback" page.
const sample = {
  amount_cents: 100000,
  created_at: "2024-06-13T11:33:44.592345",
  currency: "EGP",
  error_occured: false,
  has_parent_transaction: false,
  id: 192036465,
  integration_id: 4097558,
  is_3d_secure: true,
  is_auth: false,
  is_capture: false,
  is_refunded: false,
  is_standalone_payment: true,
  is_voided: false,
  order: { id: 217503754 },
  owner: 302852,
  pending: false,
  source_data: { pan: "2346", sub_type: "MasterCard", type: "card" },
  success: true,
};

describe("Paymob HMAC", () => {
  it("concatenates the documented fields in order (matches the docs' example string)", () => {
    expect(processedHmacString(sample)).toBe(
      "1000002024-06-13T11:33:44.592345EGPfalsefalse1920364654097558truefalsefalsefalsetruefalse217503754302852false2346MasterCardcardtrue",
    );
  });

  it("builds the same string from the response callback's query", () => {
    const q = new URLSearchParams({
      amount_cents: "100000",
      created_at: "2024-06-13T11:33:44.592345",
      currency: "EGP",
      error_occured: "false",
      has_parent_transaction: "false",
      id: "192036465",
      integration_id: "4097558",
      is_3d_secure: "true",
      is_auth: "false",
      is_capture: "false",
      is_refunded: "false",
      is_standalone_payment: "true",
      is_voided: "false",
      order: "217503754",
      owner: "302852",
      pending: "false",
      "source_data.pan": "2346",
      "source_data.sub_type": "MasterCard",
      "source_data.type": "card",
      success: "true",
    });
    expect(responseHmacString(q)).toBe(processedHmacString(sample));
    q.delete("order");
    q.set("order_id", "217503754");
    expect(responseHmacString(q)).toBe(processedHmacString(sample));
  });

  it("verifies a correct signature and rejects tampering or junk", () => {
    const data = processedHmacString(sample);
    const hmac = signHmac(data, "secret");
    expect(verifyHmac(data, hmac, "secret")).toBe(true);
    expect(verifyHmac(data, hmac.toUpperCase(), "secret")).toBe(true);
    expect(verifyHmac(processedHmacString({ ...sample, amount_cents: 1 }), hmac, "secret")).toBe(
      false,
    );
    expect(verifyHmac(data, hmac, "other")).toBe(false);
    expect(verifyHmac(data, null, "secret")).toBe(false);
    expect(verifyHmac(data, "abc", "secret")).toBe(false);
  });

  it("refuses nested objects where a scalar is expected", () => {
    expect(() => processedHmacString({ ...sample, amount_cents: { x: 1 } })).toThrow();
  });
});

describe("splitName", () => {
  it("splits into first and last name, never empty", () => {
    expect(splitName("Ali Aldakheel")).toEqual({ firstName: "Ali", lastName: "Aldakheel" });
    expect(splitName("علي بن محمد الدخيل")).toEqual({
      firstName: "علي",
      lastName: "بن محمد الدخيل",
    });
    expect(splitName("Ali")).toEqual({ firstName: "Ali", lastName: "Ali" });
  });
});
