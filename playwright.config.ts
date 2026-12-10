import { defineConfig, devices } from "@playwright/test";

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
  webServer: {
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
    },
  },
});
