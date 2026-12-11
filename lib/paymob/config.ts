import "server-only";

import { env } from "@/lib/env";

export class PaymentsNotConfiguredError extends Error {
  constructor(missing: string[]) {
    super(`Paymob is not configured: set ${missing.join(", ")} in the environment.`);
  }
}

/** Paymob settings, or a clear error naming what is missing (env vars are optional at boot). */
export function paymobConfig() {
  const missing = (
    [
      ["PAYMOB_SECRET_KEY", env.PAYMOB_SECRET_KEY],
      ["PAYMOB_PUBLIC_KEY", env.PAYMOB_PUBLIC_KEY],
      ["PAYMOB_HMAC_SECRET", env.PAYMOB_HMAC_SECRET],
      ["PAYMOB_INTEGRATION_IDS", env.PAYMOB_INTEGRATION_IDS],
    ] as const
  )
    .filter(([, value]) => !value)
    .map(([name]) => name);
  if (missing.length > 0) throw new PaymentsNotConfiguredError(missing);

  const isTestKey = env.PAYMOB_SECRET_KEY!.includes("_test_");
  if (env.PAYMOB_MODE === "test" && !isTestKey && env.NODE_ENV === "production") {
    // Guard against live keys on a test deployment (§11: live payments need explicit approval).
    throw new Error("PAYMOB_MODE=test but PAYMOB_SECRET_KEY is not a test key.");
  }
  return {
    mode: env.PAYMOB_MODE,
    baseUrl: env.PAYMOB_BASE_URL.replace(/\/$/, ""),
    checkoutUrl: env.PAYMOB_CHECKOUT_URL.replace(/\/$/, ""),
    secretKey: env.PAYMOB_SECRET_KEY!,
    publicKey: env.PAYMOB_PUBLIC_KEY!,
    hmacSecret: env.PAYMOB_HMAC_SECRET!,
    integrationIds: env.PAYMOB_INTEGRATION_IDS!.split(",").map(Number),
  };
}

export type PaymobConfig = ReturnType<typeof paymobConfig>;
