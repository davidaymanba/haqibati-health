import { defineConfig, devices } from "@playwright/test";

import { E2E_S3, MOCK_PORT, PAYMOB_ENV, REAL_PAYMOB } from "./tests/e2e/commerce-env";

/** Port 3002: 3000 is taken on the main dev machine. Override with E2E_PORT. */
const port = Number(process.env.E2E_PORT ?? 3002);
const baseURL = `http://localhost:${port}`;

export default defineConfig({
  testDir: "./tests/e2e",
  testMatch: "**/*.spec.ts",
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? "github" : "list",
  use: { baseURL, trace: "retain-on-failure" },
  projects: [{ name: "chromium", use: { ...devices["Desktop Chrome"] } }],
  globalSetup: "./tests/e2e/global-setup.ts",
  webServer: [
    {
      // A production build, so the motion code is tested as it ships.
      command: `pnpm build && pnpm start -p ${port}`,
      url: `${baseURL}/ar`,
      reuseExistingServer: !process.env.CI,
      timeout: 300_000,
      env: {
        NEXT_PUBLIC_SITE_URL: baseURL,
        BETTER_AUTH_URL: baseURL,
        ENABLE_LAB: "1",
        NEXT_PUBLIC_MOTION_DEBUG: "1",
        // Files: the local S3, never the real R2 bucket.
        R2_ENDPOINT: E2E_S3.endpoint,
        R2_ACCOUNT_ID: "local",
        R2_ACCESS_KEY_ID: E2E_S3.accessKeyId,
        R2_SECRET_ACCESS_KEY: E2E_S3.secretAccessKey,
        R2_BUCKET: E2E_S3.bucket,
        // Payments: real sandbox keys from .env.local if present, else the local mock.
        ...PAYMOB_ENV,
      },
    },
    ...(REAL_PAYMOB
      ? []
      : [
          {
            command: `node tests/e2e/paymob-mock.mjs`,
            url: `http://127.0.0.1:${MOCK_PORT}/`,
            reuseExistingServer: !process.env.CI,
            env: { PAYMOB_MOCK_PORT: String(MOCK_PORT), PAYMOB_MOCK_SECRET_KEY: "sk_test_mock" },
          },
        ]),
  ],
});
