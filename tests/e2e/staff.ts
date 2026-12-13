/**
 * Creates the e2e staff accounts (owner, admin, editor) with 2FA enrolled, and writes their
 * passwords and otpauth URIs to tests/e2e/.staff.json (git-ignored) for the admin specs.
 * Accounts use the reserved example.test domain and are recreated on every run.
 *
 *   tsx --env-file=.env.local tests/e2e/staff.ts
 */
import { writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

import { inArray } from "drizzle-orm";

import { db, pool } from "@/db";
import { user } from "@/db/schema";

import { TestBrowser, totpFromUri } from "../helpers/auth-client";

export const STAFF = {
  owner: "e2e-owner@example.test",
  admin: "e2e-admin@example.test",
  editor: "e2e-editor@example.test",
} as const;
const PASSWORD = "e2e-staff-password-1";

async function main() {
  await db.delete(user).where(inArray(user.email, Object.values(STAFF)));
  const out: Record<string, { email: string; password: string; totpURI: string }> = {};
  for (const [role, email] of Object.entries(STAFF)) {
    const browser = new TestBrowser();
    const signUp = await browser.request("/sign-up/email", {
      body: { email, password: PASSWORD, name: `E2E ${role}` },
    });
    if (signUp.status !== 200) throw new Error(`sign-up ${email}: ${signUp.status}`);
    await db
      .update(user)
      .set({ role, emailVerified: true })
      .where(inArray(user.email, [email]));
    const enable = await browser.request("/two-factor/enable", { body: { password: PASSWORD } });
    const totpURI = String(enable.json?.totpURI ?? "");
    const verify = await browser.request("/two-factor/verify-totp", {
      body: { code: totpFromUri(totpURI) },
    });
    if (verify.status !== 200) throw new Error(`2FA ${email}: ${verify.status}`);
    out[role] = { email, password: PASSWORD, totpURI };
  }
  writeFileSync(
    fileURLToPath(new URL("./.staff.json", import.meta.url)),
    JSON.stringify(out, null, 2),
  );
}

main()
  .then(() => pool.end())
  .catch(async (error) => {
    console.error(error);
    await pool.end();
    process.exit(1);
  });
