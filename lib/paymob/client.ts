import "server-only";

import { z } from "zod";

import type { PaymobConfig } from "./config";

/**
 * Paymob KSA Intention API (docs checked 2026-12-11):
 *   POST {base}/v1/intention/   Authorization: Token <secret key>
 * Amounts are in the smallest unit (halalas), item amounts must sum to the total, item names
 * are ≤ 50 chars. `special_reference` comes back in callbacks as `order.merchant_order_id`.
 * The customer is then sent to {checkout}/?publicKey=…&clientSecret=… (Unified Checkout).
 */

export type IntentionInput = {
  amount: number;
  reference: string;
  items: { name: string; amount: number; description?: string }[];
  billing: { firstName: string; lastName: string; email: string; phone: string };
  notificationUrl: string;
  redirectionUrl: string;
};

const intentionResponse = z.object({
  id: z.union([z.string(), z.number()]).transform(String),
  client_secret: z.string().min(10),
  intention_order_id: z.union([z.string(), z.number()]).transform(String).optional(),
});
export type Intention = z.infer<typeof intentionResponse>;

export class PaymobError extends Error {
  constructor(
    message: string,
    public readonly status?: number,
  ) {
    super(message);
  }
}

/** Splits a full name for billing_data (both parts required, ≤ 50 chars each). */
export function splitName(full: string): { firstName: string; lastName: string } {
  const parts = full.trim().split(/\s+/);
  const firstName = (parts[0] ?? "-").slice(0, 50);
  const lastName = (parts.slice(1).join(" ") || firstName).slice(0, 50);
  return { firstName, lastName };
}

export async function createIntention(
  config: PaymobConfig,
  input: IntentionInput,
  fetchImpl: typeof fetch = fetch,
): Promise<Intention> {
  const itemsTotal = input.items.reduce((a, i) => a + i.amount, 0);
  if (itemsTotal !== input.amount) {
    throw new PaymobError(`Item amounts (${itemsTotal}) must equal the total (${input.amount})`);
  }
  const body = {
    amount: input.amount,
    currency: "SAR",
    payment_methods: config.integrationIds,
    items: input.items.map((i) => ({
      name: i.name.slice(0, 50),
      amount: i.amount,
      description: (i.description ?? i.name).slice(0, 255),
      quantity: 1,
    })),
    billing_data: {
      first_name: input.billing.firstName,
      last_name: input.billing.lastName,
      email: input.billing.email,
      phone_number: input.billing.phone,
      country: "SA",
    },
    special_reference: input.reference,
    notification_url: input.notificationUrl,
    redirection_url: input.redirectionUrl,
  };

  const response = await fetchImpl(`${config.baseUrl}/v1/intention/`, {
    method: "POST",
    headers: { Authorization: `Token ${config.secretKey}`, "Content-Type": "application/json" },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(15_000),
  });
  const text = await response.text();
  if (!response.ok) {
    // Never log the request (it carries customer data); the response explains the problem.
    throw new PaymobError(
      `Paymob intention failed (${response.status}): ${text.slice(0, 500)}`,
      response.status,
    );
  }
  const parsed = intentionResponse.safeParse(JSON.parse(text));
  if (!parsed.success) throw new PaymobError("Unexpected Paymob intention response");
  return parsed.data;
}

export function checkoutUrl(config: PaymobConfig, clientSecret: string): string {
  const url = new URL(`${config.checkoutUrl}/`);
  url.searchParams.set("publicKey", config.publicKey);
  url.searchParams.set("clientSecret", clientSecret);
  return url.toString();
}
