import { config } from "dotenv";

// The app under test reads .env.local; the e2e process needs the same values (DB, Paymob).
config({ path: ".env.local", quiet: true });

/** Local S3 (RustFS from compose.yaml). e2e never touches the real R2 bucket. */
export const E2E_S3 = {
  endpoint: "http://127.0.0.1:9000",
  accessKeyId: "devaccess",
  secretAccessKey: "devsecret123",
  bucket: "haqibati-e2e",
};

export const E2E_FILES = [
  { slug: "bls-aha", filename: "bls-aha-e2e.pdf" },
  { slug: "jadah-ten", filename: "jadah-ten-e2e.pdf" },
] as const;

export const MOCK_PORT = 3998;

/** Real sandbox keys in .env.local → real Paymob; otherwise the local mock with fake keys. */
export const REAL_PAYMOB = Boolean(process.env.PAYMOB_SECRET_KEY && process.env.PAYMOB_HMAC_SECRET);

export const PAYMOB_ENV: Record<string, string> = REAL_PAYMOB
  ? {}
  : {
      PAYMOB_MODE: "test",
      PAYMOB_BASE_URL: `http://127.0.0.1:${MOCK_PORT}`,
      PAYMOB_CHECKOUT_URL: `http://127.0.0.1:${MOCK_PORT}`,
      PAYMOB_SECRET_KEY: "sk_test_mock",
      PAYMOB_PUBLIC_KEY: "pk_test_mock",
      PAYMOB_HMAC_SECRET: "hmac_test_mock_secret",
      PAYMOB_INTEGRATION_IDS: "111",
    };

/** The HMAC secret the server under test verifies with. */
export const HMAC_SECRET = REAL_PAYMOB
  ? process.env.PAYMOB_HMAC_SECRET!
  : PAYMOB_ENV.PAYMOB_HMAC_SECRET!;
