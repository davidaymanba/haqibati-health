import { eq } from "drizzle-orm";
import { afterAll, beforeEach, describe, expect, it } from "vitest";

import { db, pool } from "@/db";
import { user } from "@/db/schema";
import { evaluateStaffAccess } from "@/lib/auth/access";
import { testOutbox } from "@/lib/email/send";

import { TestBrowser, totpFromUri } from "../helpers/auth-client";

const PASSWORD = "correct-horse-battery";
let counter = 0;
const uniqueEmail = (prefix: string) => `${prefix}-${Date.now()}-${counter++}@example.test`;

async function setRole(email: string, role: string) {
  await db.update(user).set({ role }).where(eq(user.email, email));
}

async function signUp(browser: TestBrowser, email: string) {
  const res = await browser.request("/sign-up/email", {
    body: { email, password: PASSWORD, name: "Test User" },
  });
  expect(res.status).toBe(200);
}

function linkFrom(message: { text: string }) {
  const url = /https?:\/\/\S+/.exec(message.text)?.[0];
  if (!url) throw new Error("No link in email");
  return url;
}

beforeEach(() => {
  testOutbox.length = 0;
});

afterAll(async () => {
  await pool.end();
});

describe("customer magic link", () => {
  it("signs a new customer in, in the requested language", async () => {
    const browser = new TestBrowser();
    const email = uniqueEmail("customer");

    const res = await browser.request("/sign-in/magic-link", {
      body: { email, callbackURL: "/en/account", metadata: { locale: "en" } },
    });
    expect(res.status).toBe(200);
    expect(testOutbox).toHaveLength(1);
    expect(testOutbox[0]!.to).toBe(email);
    expect(testOutbox[0]!.subject).toBe("Your sign-in link for Haqibati Health");

    const verify = await browser.request(linkFrom(testOutbox[0]!));
    expect(verify.status).toBe(302);
    expect(verify.headers.get("location")).toContain("/en/account");
    expect(browser.hasSessionCookie()).toBe(true);

    const session = await browser.session();
    expect(session?.user.email).toBe(email);
    expect(session?.user.role).toBe("customer");
    expect(evaluateStaffAccess(session)).toMatchObject({ ok: false, reason: "not-staff" });
  });

  it("sends Arabic by default", async () => {
    const browser = new TestBrowser();
    await browser.request("/sign-in/magic-link", { body: { email: uniqueEmail("ar") } });
    expect(testOutbox[0]!.subject).toContain("حقيبتي الصحية");
  });

  it("a link works only once", async () => {
    const browser = new TestBrowser();
    await browser.request("/sign-in/magic-link", { body: { email: uniqueEmail("once") } });
    const link = linkFrom(testOutbox[0]!);
    await browser.request(link);
    const second = new TestBrowser();
    await second.request(link);
    expect(second.hasSessionCookie()).toBe(false);
  });
});

describe("staff cannot use magic links (they bypass 2FA)", () => {
  it("sends nothing to a staff address, with the same response as for customers", async () => {
    const browser = new TestBrowser();
    const email = uniqueEmail("staff");
    await signUp(new TestBrowser(), email);
    await setRole(email, "admin");

    const res = await browser.request("/sign-in/magic-link", { body: { email } });
    expect(res.status).toBe(200);
    expect(testOutbox).toHaveLength(0);
  });

  // A link is requested while the address is a customer, then the account is promoted
  // before the link is used. The session hook must refuse it.
  async function linkThenSetRole(role: string) {
    const browser = new TestBrowser();
    const email = uniqueEmail(`promoted-${role}`);
    await signUp(new TestBrowser(), email);
    await browser.request("/sign-in/magic-link", { body: { email } });
    const link = linkFrom(testOutbox[0]!);
    await setRole(email, role);
    await browser.request(link);
    return browser;
  }

  it("control: the same flow signs a customer in", async () => {
    const browser = await linkThenSetRole("customer");
    expect(browser.hasSessionCookie()).toBe(true);
    expect((await browser.session())?.user.role).toBe("customer");
  });

  it("refuses a link issued before the account became staff", async () => {
    const browser = await linkThenSetRole("owner");
    expect(browser.hasSessionCookie()).toBe(false);
    expect(await browser.session()).toBeNull();
  });
});

describe("staff 2FA (TOTP)", () => {
  it("enrols, then requires the code on every password sign-in", async () => {
    const browser = new TestBrowser();
    const email = uniqueEmail("owner");
    await signUp(browser, email);
    await setRole(email, "owner");

    // Signed in but 2FA not enabled yet → admin sends them to setup.
    let session = await browser.session();
    expect(evaluateStaffAccess(session)).toMatchObject({ reason: "needs-2fa" });
    expect(evaluateStaffAccess(session, { allowWithout2fa: true }).ok).toBe(true);

    // Enrol.
    const enable = await browser.request("/two-factor/enable", { body: { password: PASSWORD } });
    expect(enable.status).toBe(200);
    const totpURI = String(enable.json?.totpURI);
    expect(totpURI).toMatch(/^otpauth:\/\/totp\//);
    expect(totpURI).toContain("issuer=Haqibati");
    expect(enable.json?.backupCodes).toHaveLength(10);

    const confirm = await browser.request("/two-factor/verify-totp", {
      body: { code: totpFromUri(totpURI) },
    });
    expect(confirm.status).toBe(200);
    session = await browser.session();
    expect(session?.user.twoFactorEnabled).toBe(true);
    expect(evaluateStaffAccess(session, { permission: "team:manage" })).toEqual({
      ok: true,
      role: "owner",
    });

    // Sign out and back in: the password alone is not enough.
    await browser.request("/sign-out", { body: {} });
    const fresh = new TestBrowser();
    const signIn = await fresh.request("/sign-in/email", { body: { email, password: PASSWORD } });
    expect(signIn.status).toBe(200);
    expect(signIn.json?.twoFactorRedirect).toBe(true);
    expect(await fresh.session()).toBeNull();

    const wrong = await fresh.request("/two-factor/verify-totp", { body: { code: "000000" } });
    expect(wrong.status).toBeGreaterThanOrEqual(400);
    expect(await fresh.session()).toBeNull();

    // Next 30 s window: still accepted (±1 step), and avoids reusing the enrolment code.
    const right = await fresh.request("/two-factor/verify-totp", {
      body: { code: totpFromUri(totpURI, 30) },
    });
    expect(right.status).toBe(200);
    const after = await fresh.session();
    expect(after?.user.email).toBe(email);
    expect(evaluateStaffAccess(after).ok).toBe(true);
  });
});

describe("role checks on real sessions", () => {
  it("an editor with 2FA reaches products but not orders", async () => {
    const browser = new TestBrowser();
    const email = uniqueEmail("editor");
    await signUp(browser, email);
    await db
      .update(user)
      .set({ role: "editor", twoFactorEnabled: true })
      .where(eq(user.email, email));

    const session = await browser.session();
    expect(evaluateStaffAccess(session, { permission: "products:manage" }).ok).toBe(true);
    expect(evaluateStaffAccess(session, { permission: "orders:manage" })).toMatchObject({
      reason: "forbidden",
    });
  });

  it("sign-up cannot choose its own role", async () => {
    const browser = new TestBrowser();
    const email = uniqueEmail("sneaky");
    await browser.request("/sign-up/email", {
      body: { email, password: PASSWORD, name: "Sneaky", role: "owner" },
    });
    const [row] = await db.select({ role: user.role }).from(user).where(eq(user.email, email));
    expect(row?.role ?? "customer").toBe("customer");
  });
});
