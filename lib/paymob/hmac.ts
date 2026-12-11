import { createHmac, timingSafeEqual } from "node:crypto";

/**
 * Paymob transaction-callback HMAC (KSA docs, "HMAC Transaction Callback", checked 2026-12-11):
 * concatenate these values in this exact order, HMAC-SHA512 with the HMAC secret, hex digest,
 * compare with the `hmac` query parameter. Processed (POST JSON) reads `obj.id` / `obj.order.id`;
 * Response (GET query) reads `id` / `order_id` (the docs' sample uses `order`, so both are read).
 */
export const HMAC_FIELDS = [
  "amount_cents",
  "created_at",
  "currency",
  "error_occured",
  "has_parent_transaction",
  "id",
  "integration_id",
  "is_3d_secure",
  "is_auth",
  "is_capture",
  "is_refunded",
  "is_standalone_payment",
  "is_voided",
  "order.id",
  "owner",
  "pending",
  "source_data.pan",
  "source_data.sub_type",
  "source_data.type",
  "success",
] as const;

function stringify(value: unknown): string {
  if (value === null || value === undefined) return "";
  if (typeof value === "boolean") return value ? "true" : "false";
  if (typeof value === "number" || typeof value === "string") return String(value);
  // A nested object here means the payload is not the expected shape.
  throw new Error("Unexpected non-scalar value in HMAC field");
}

function get(obj: Record<string, unknown>, path: string): unknown {
  let current: unknown = obj;
  for (const part of path.split(".")) {
    if (current === null || typeof current !== "object") return undefined;
    current = (current as Record<string, unknown>)[part];
  }
  return current;
}

/** The concatenated string for a processed-callback `obj` (POST JSON). */
export function processedHmacString(obj: Record<string, unknown>): string {
  return HMAC_FIELDS.map((field) => stringify(get(obj, field))).join("");
}

/** The concatenated string for a response-callback query (GET). */
export function responseHmacString(query: URLSearchParams): string {
  return HMAC_FIELDS.map((field) => {
    if (field === "order.id") return query.get("order_id") ?? query.get("order") ?? "";
    return query.get(field) ?? "";
  }).join("");
}

export function signHmac(data: string, secret: string): string {
  return createHmac("sha512", secret).update(data, "utf8").digest("hex");
}

/** Constant-time comparison of a received hex HMAC against the expected one. */
export function verifyHmac(
  data: string,
  received: string | null | undefined,
  secret: string,
): boolean {
  if (!received || !/^[0-9a-f]{128}$/i.test(received)) return false;
  const expected = Buffer.from(signHmac(data, secret), "hex");
  const actual = Buffer.from(received.toLowerCase(), "hex");
  return expected.length === actual.length && timingSafeEqual(expected, actual);
}
