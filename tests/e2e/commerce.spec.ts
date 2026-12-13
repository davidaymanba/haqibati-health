import { type APIRequestContext, expect, type Page, test } from "@playwright/test";
import mysql from "mysql2/promise";

import { processedHmacString, responseHmacString, signHmac } from "@/lib/paymob/hmac";

import { HMAC_SECRET } from "./commerce-env";
import { skipIntro } from "./helpers";
import {
  AR,
  db,
  EN,
  expectPaymobCheckout,
  fillCheckout,
  freshIp,
  latestOrder,
  signInByEmail,
  uniqueEmail,
  visible,
  waitForMail,
} from "./shop";

/**
 * §14 Phase 4 "done when": buy a kit, a free item and a consultation; downloads work and
 * expire; emails arrive. Paymob cannot call localhost, so the test plays its two callbacks —
 * a signed webhook, then the signed browser return — exactly as Paymob sends them. With real
 * sandbox keys in .env.local the intention is created on Paymob's sandbox; without, on a mock.
 */

/** Plays Paymob: the processed callback (server → server), then the response redirect (browser). */
async function completePayment(
  page: Page,
  request: APIRequestContext,
  email: string,
  success = true,
) {
  const order = await latestOrder(email);
  const txnId = 300_000_000 + Math.floor(Math.random() * 1_000_000_000);
  const obj = {
    id: txnId,
    pending: false,
    amount_cents: order.total,
    success,
    is_auth: false,
    is_capture: false,
    is_standalone_payment: true,
    is_voided: false,
    is_refunded: false,
    is_3d_secure: true,
    integration_id: 111,
    has_parent_transaction: false,
    order: { id: txnId + 1, merchant_order_id: order.id },
    created_at: new Date().toISOString(),
    currency: "SAR",
    error_occured: !success,
    owner: 1,
    source_data: { type: "card", pan: "2346", sub_type: "MasterCard" },
  };
  const webhook = await request.post(
    `/api/paymob/webhook?hmac=${signHmac(processedHmacString(obj), HMAC_SECRET)}`,
    { data: { type: "TRANSACTION", obj } },
  );
  expect(webhook.status()).toBe(200);

  const query = new URLSearchParams();
  for (const [k, v] of Object.entries(obj)) {
    if (k === "order") query.set("order", String(obj.order.id));
    else if (k === "source_data") {
      for (const [sk, sv] of Object.entries(obj.source_data)) query.set(`source_data.${sk}`, sv);
    } else query.set(k, String(v));
  }
  query.set("hmac", signHmac(responseHmacString(query), HMAC_SECRET));
  await page.goto(
    `/api/paymob/return?ref=${order.id}&lang=${page.url().includes("/en/") ? "en" : "ar"}&${query}`,
  );
  return order;
}

test.describe("commerce", () => {
  test.beforeEach(async ({ page, baseURL }) => {
    await skipIntro(page, baseURL as string);
    await freshIp(page);
  });

  test("buys a kit as a guest: pay, confirmation email, sign in, download, limit", async ({
    page,
    request,
  }) => {
    const email = uniqueEmail("kit");
    await page.goto("/ar/shop/bls-aha");
    await page.getByRole("button", { name: "اشترِ الآن" }).click();
    await page.waitForURL(/\/ar\/cart$/);
    await expect(page.getByRole("main").getByText("BLS", { exact: false }).first()).toBeVisible();
    await page.getByRole("link", { name: "إتمام الطلب" }).click();
    await page.waitForURL(/\/ar\/checkout$/);

    await fillCheckout(page, email, AR);
    await page.getByRole("button", { name: "الدفع الآمن" }).click();
    await expectPaymobCheckout(page);

    const order = await completePayment(page, request, email);
    await page.waitForURL(/\/ar\/checkout\/success\?ref=/);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("تم الطلب بنجاح");
    await expect(page.locator("#main").getByText(order.number)).toBeVisible();
    expect((await latestOrder(email)).status).toBe("paid");
    await waitForMail(request, email, new RegExp(order.number));

    // The guest got an account: sign in with an email link and download.
    await signInByEmail(page, request, email, "/account/downloads");
    await page.waitForURL(/\/ar\/account\/downloads$/);
    const download = page.locator("#main").getByRole("link", { name: "تحميل", exact: true });
    await expect(download).toHaveCount(1);
    const href = (await download.getAttribute("href"))!;
    const res = await page.request.get(href, { maxRedirects: 0 });
    expect(res.status()).toBe(302);
    const location = new URL(res.headers()["location"]!);
    expect(location.searchParams.get("X-Amz-Expires")).toBe("300");
    expect(location.pathname).toContain("bls-aha-e2e.pdf");
    const file = await page.request.get(location.toString());
    expect((await file.body()).subarray(0, 5).toString()).toBe("%PDF-");

    // Use up the remaining downloads: the link disappears and the route refuses.
    const conn = await db();
    await conn.query("UPDATE download_grants SET downloads_used = max_downloads WHERE email = ?", [
      email,
    ]);
    await page.reload();
    await expect(
      page.locator("#main").getByRole("link", { name: "تحميل", exact: true }),
    ).toHaveCount(0);
    const refused = await page.request.get(href, { maxRedirects: 0 });
    expect(refused.headers()["location"]).toContain("error=exhausted");

    // An expired grant is refused too, even with downloads left.
    await conn.query(
      "UPDATE download_grants SET downloads_used = 0, expires_at = UTC_TIMESTAMP(3) - INTERVAL 1 MINUTE WHERE email = ?",
      [email],
    );
    await conn.end();
    const expired = await page.request.get(href, { maxRedirects: 0 });
    expect(expired.headers()["location"]).toContain("error=expired");
  });

  test("gets a free item without payment and receives it by email", async ({ page, request }) => {
    const email = uniqueEmail("free");
    await page.goto("/en/shop/jadah-ten");
    await page.getByRole("button", { name: "Get it free" }).click();
    await page.waitForURL(/\/en\/cart$/);
    await page.getByRole("link", { name: "Checkout" }).click();
    await page.waitForURL(/\/en\/checkout$/);
    await fillCheckout(page, email, EN);
    await page.getByRole("button", { name: "Get it free" }).click();
    await page.waitForURL(/\/en\/checkout\/success\?ref=/);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("Order complete");
    const order = await latestOrder(email);
    expect(order).toMatchObject({ status: "paid", total: 0 });
    await waitForMail(request, email, /is ready/);
  });

  test("books a consultation: hold, pay, confirmation with a calendar file", async ({
    page,
    request,
  }) => {
    const email = uniqueEmail("book");
    await page.goto("/ar/consultation#book");
    const book = page.locator("#book");
    // A later day than "first", so parallel runs rarely pick the same slot.
    const days = book.getByRole("button", { pressed: false });
    if ((await days.count()) > 2) await days.nth(Math.floor(Math.random() * 3)).click();
    const times = book.locator("input[name='slot']");
    await times.nth(Math.floor(Math.random() * (await times.count()))).check({ force: true });
    await fillCheckout(page, email, AR);
    await visible(page.getByLabel("موضوع الاستشارة")).fill("تنظيم دورة BLS");
    await page.getByRole("button", { name: "احجز وادفع" }).click();
    await expectPaymobCheckout(page);

    const order = await completePayment(page, request, email);
    await page.waitForURL(/\/ar\/checkout\/success\?ref=/);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("تم الطلب بنجاح");
    const mail = await waitForMail(request, email, new RegExp(`حجز الاستشارة ${order.number}`));
    expect(mail.Attachments).toBe(1);

    const conn = await db();
    const [rows] = await conn.query<mysql.RowDataPacket[]>(
      "SELECT b.status AS booking, s.status AS slot FROM bookings b JOIN consultation_slots s ON s.id = b.slot_id WHERE b.order_id = ?",
      [order.id],
    );
    await conn.end();
    expect(rows[0]).toMatchObject({ booking: "confirmed", slot: "booked" });
  });

  test("an existing account must sign in before paying", async ({ page }) => {
    const email = uniqueEmail("existing");
    const conn = await db();
    await conn.query(
      "INSERT INTO user (id, name, email, email_verified, role, created_at, updated_at) VALUES (?, 'Existing', ?, 0, 'customer', NOW(3), NOW(3))",
      [crypto.randomUUID(), email],
    );
    await conn.end();
    await page.goto("/ar/shop/bls-aha");
    await page.getByRole("button", { name: "اشترِ الآن" }).click();
    await page.waitForURL(/\/ar\/cart$/);
    await page.getByRole("link", { name: "إتمام الطلب" }).click();
    await fillCheckout(page, email, AR);
    await page.getByRole("button", { name: "الدفع الآمن" }).click();
    await expect(page.getByRole("link", { name: "تسجيل الدخول" })).toHaveAttribute(
      "href",
      /\/ar\/auth\/sign-in\?next=\/checkout/,
    );
  });

  test("a failed payment shows the failure page and keeps the cart", async ({ page, request }) => {
    const email = uniqueEmail("fail");
    await page.goto("/en/shop/bls-aha");
    await page.getByRole("button", { name: "Buy now" }).click();
    await page.waitForURL(/\/en\/cart$/);
    await page.getByRole("link", { name: "Checkout" }).click();
    await fillCheckout(page, email, EN);
    await page.getByRole("button", { name: "Pay securely" }).click();
    await expectPaymobCheckout(page);
    await completePayment(page, request, email, false);
    await page.waitForURL(/\/en\/checkout\/failed\?ref=/);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("Payment not completed");
    expect((await latestOrder(email)).status).toBe("failed");
    await page.getByRole("link", { name: "Try again" }).click();
    await page.waitForURL(/\/en\/checkout$/);
  });
});
