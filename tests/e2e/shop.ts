import { type APIRequestContext, expect, type Locator, type Page } from "@playwright/test";
import mysql from "mysql2/promise";

import { MOCK_PORT, REAL_PAYMOB } from "./commerce-env";

/** Shared by the commerce and admin specs: checkout, Mailpit, customer sign-in. */

export const MAILPIT = "http://localhost:8025";

/**
 * Request-time sections stream in: for a moment the hidden streamed copy and the rendered one
 * are both in the DOM (plus React Activity copies), so form fields are matched when visible.
 */
export function visible(locator: Locator) {
  return locator.locator("visible=true");
}

export function db() {
  return mysql.createConnection({ uri: process.env.DATABASE_URL!, timezone: "Z" });
}

export function uniqueEmail(prefix: string) {
  return `e2e-${prefix}-${crypto.randomUUID().slice(0, 8)}@example.test`;
}

/** Each test looks like a different visitor to the rate limiter. */
export async function freshIp(page: Page) {
  await page.context().setExtraHTTPHeaders({
    "x-forwarded-for": `203.0.113.${Math.floor(Math.random() * 250) + 1}`,
  });
}

export async function latestOrder(email: string) {
  const conn = await db();
  try {
    const [rows] = await conn.query<mysql.RowDataPacket[]>(
      "SELECT id, number, total, status FROM orders WHERE email = ? ORDER BY created_at DESC LIMIT 1",
      [email],
    );
    return rows[0] as { id: string; number: string; total: number; status: string };
  } finally {
    await conn.end();
  }
}

/** Waits until checkout hands the browser to Paymob (sandbox or mock) and checks the URL. */
export async function expectPaymobCheckout(page: Page) {
  const host = REAL_PAYMOB ? "ksa.checkout.paymob.com" : `127.0.0.1:${MOCK_PORT}`;
  await page.waitForURL((url) => url.host === host, { timeout: 20_000 });
  const url = new URL(page.url());
  expect(url.searchParams.get("clientSecret")).toBeTruthy();
  expect(url.searchParams.get("publicKey")).toBeTruthy();
  await page.goBack(); // the "return" lands on our site anyway; keep the page on our origin
}

export type MailSummary = { ID: string; Subject: string; Attachments: number };

export async function waitForMail(request: APIRequestContext, to: string, subject: RegExp) {
  let found: MailSummary | undefined;
  await expect
    .poll(
      async () => {
        const res = await request.get(
          `${MAILPIT}/api/v1/search?query=${encodeURIComponent(`to:"${to}"`)}`,
        );
        const { messages } = (await res.json()) as { messages: MailSummary[] };
        found = messages.find((m) => subject.test(m.Subject));
        return Boolean(found);
      },
      { timeout: 20_000 },
    )
    .toBe(true);
  return found!;
}

export async function fillCheckout(
  page: Page,
  email: string,
  labels: { name: RegExp; email: RegExp; phone: RegExp },
) {
  await visible(page.getByLabel(labels.name)).fill("E2E Buyer");
  await visible(page.getByLabel(labels.email)).fill(email);
  await visible(page.getByLabel(labels.phone)).fill("0554889296");
}

export const AR = { name: /الاسم الكامل/, email: /البريد الإلكتروني/, phone: /رقم الجوال/ };
export const EN = { name: /Full name/, email: /^Email$/, phone: /Mobile number/ };

/** Signs a customer in with a magic link read from Mailpit. */
export async function signInByEmail(
  page: Page,
  request: APIRequestContext,
  email: string,
  next: string,
) {
  await page.goto(`/ar/auth/sign-in?next=${next}&email=${encodeURIComponent(email)}`);
  await page.getByRole("button", { name: "أرسل لي رابط الدخول" }).click();
  await page.waitForURL(/check-email/);
  const mail = await waitForMail(request, email, /رابط الدخول/);
  const full = await (await request.get(`${MAILPIT}/api/v1/message/${mail.ID}`)).json();
  const link = /https?:\/\/[^\s"<>]+magic-link\/verify[^\s"<>]+/.exec(full.Text as string)?.[0];
  expect(link).toBeTruthy();
  await page.goto(link!.replace(/&amp;/g, "&"));
}
