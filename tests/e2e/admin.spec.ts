import { existsSync, readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

import AxeBuilder from "@axe-core/playwright";
import { type Browser, expect, type Page, test } from "@playwright/test";
import type mysql from "mysql2/promise";

import { totpFromUri } from "../helpers/totp";
import { skipIntro } from "./helpers";
import {
  AR,
  db,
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
 * §14 Phase 5 "done when": the owner runs the shop from /admin without touching code, and roles
 * hold. Staff sign in for real (password + TOTP from the e2e accounts' secrets). Files go to the
 * local S3; payments are never real: orders are left pending and marked paid by hand.
 */

type Role = "owner" | "admin" | "editor";
type StaffFile = Record<Role, { email: string; password: string; totpURI: string }>;

const STAFF_FILE = fileURLToPath(new URL("./.staff.json", import.meta.url));
const staff: StaffFile | null = existsSync(STAFF_FILE)
  ? (JSON.parse(readFileSync(STAFF_FILE, "utf8")) as StaffFile)
  : null;

test.skip(!staff, "Run `pnpm tsx --env-file=.env.local tests/e2e/staff.ts` once to create staff.");

const SLUG_PREFIX = "e2e-admin-";

/** Password, then the code an authenticator app would show. */
async function signIn(page: Page, role: Role) {
  const account = staff![role];
  await page.goto("/admin/login");
  await visible(page.getByLabel("البريد الإلكتروني")).fill(account.email);
  await visible(page.getByLabel("كلمة المرور")).fill(account.password);
  await page.getByRole("button", { name: "دخول", exact: true }).click();
  await page.waitForURL(/\/admin\/2fa$/);
  await visible(page.getByLabel("الرمز")).fill(totpFromUri(account.totpURI));
  await page.getByRole("button", { name: "تحقّق" }).click();
  await page.waitForURL(/\/admin$/);
}

/** A second, unrelated browser: the customer. */
async function customerPage(browser: Browser, baseURL: string) {
  const context = await browser.newContext();
  const page = await context.newPage();
  await skipIntro(page, baseURL);
  return page;
}

async function query<T>(sql: string, params: unknown[]) {
  const conn = await db();
  try {
    const [rows] = await conn.query<mysql.RowDataPacket[]>(sql, params);
    return rows as T[];
  } finally {
    await conn.end();
  }
}

/** Marks a pending order paid from its admin page, as the owner would after a bank transfer. */
async function markPaid(page: Page, orderId: string) {
  await page.goto(`/admin/orders/${orderId}`);
  await page.getByRole("button", { name: "تعليم كمدفوع" }).click();
  const dialog = page.locator("dialog[open]");
  await dialog.getByLabel(/السبب/).fill("تحويل بنكي (اختبار e2e)");
  await dialog.getByRole("button", { name: "تأكيد" }).click();
  await expect(page.getByText("تم التحديث").first()).toBeVisible();
  await expect.poll(async () => (await latestOrderById(orderId)).status).toBe("paid");
}

async function latestOrderById(id: string) {
  const [row] = await query<{ status: string }>("SELECT status FROM orders WHERE id = ?", [id]);
  return row!;
}

test.afterAll(async () => {
  // Only rows this spec created: products with its slug prefix (never sold).
  const conn = await db();
  try {
    await conn.query(
      "DELETE f FROM product_files f JOIN products p ON p.id = f.product_id WHERE p.slug LIKE ?",
      [`${SLUG_PREFIX}%`],
    );
    await conn.query("DELETE FROM products WHERE slug LIKE ?", [`${SLUG_PREFIX}%`]);
  } finally {
    await conn.end();
  }
});

test.describe("admin", () => {
  test.beforeEach(async ({ page, baseURL }) => {
    await skipIntro(page, baseURL as string);
    await freshIp(page);
  });

  test("owner creates a product, uploads its file, publishes it, and it is in the shop", async ({
    page,
  }) => {
    const slug = `${SLUG_PREFIX}${crypto.randomUUID().slice(0, 8)}`;
    const title = `حقيبة اختبار ${slug.slice(-8)}`;
    await signIn(page, "owner");

    await page.goto("/admin/products/new");
    await visible(page.getByLabel("الاسم (عربي)")).fill(title);
    await visible(page.getByLabel("الرابط (slug)")).fill(slug);
    await visible(page.getByLabel("النوع")).selectOption({ label: "حقيبة" });
    await page.getByRole("button", { name: "إنشاء مسودة" }).click();
    await page.waitForURL(/\/admin\/products\/[0-9a-f-]{36}$/);

    await page.getByRole("tab", { name: "التسعير" }).click();
    await visible(page.getByLabel("السعر (ريال)")).fill("149");

    await page.getByRole("tab", { name: "الملفات" }).click();
    await page.locator("input[type=file][multiple]").setInputFiles({
      name: "e2e-admin-kit.pdf",
      mimeType: "application/pdf",
      buffer: Buffer.from("%PDF-1.4\n% e2e admin upload\n%%EOF\n"),
    });
    await expect(page.getByText("تم رفع e2e-admin-kit.pdf")).toBeVisible({ timeout: 20_000 });

    await page.getByRole("tab", { name: "التسعير" }).click(); // status sits with the price
    await visible(page.getByLabel("الحالة")).selectOption({ label: "منشور" });
    await page.getByRole("button", { name: "حفظ", exact: true }).click();
    await expect(
      page.getByText("كل التعديلات محفوظة").or(page.getByText("تم الحفظ")).first(),
    ).toBeVisible({ timeout: 15_000 });

    const [row] = await query<{ status: string; regular_price: number; files: number }>(
      "SELECT p.status, p.regular_price, (SELECT COUNT(*) FROM product_files f WHERE f.product_id = p.id) AS files FROM products p WHERE p.slug = ?",
      [slug],
    );
    expect(row).toMatchObject({ status: "published", regular_price: 14900, files: 1 });

    // The catalogue cache was refreshed: the product is listed and its page is live.
    await page.goto("/ar/shop");
    await expect(page.locator("#main").getByText(title)).toBeVisible();
    const live = await page.goto(`/ar/shop/${slug}`);
    expect(live?.status()).toBe(200);
  });

  test("owner marks a pending order paid; the customer can download", async ({
    page,
    browser,
    baseURL,
    request,
  }) => {
    // The customer checks out but never pays online.
    const customer = await customerPage(browser, baseURL as string);
    await freshIp(customer);
    const email = uniqueEmail("admin-paid");
    await customer.goto("/ar/shop/bls-aha");
    await customer.getByRole("button", { name: "اشترِ الآن" }).click();
    await customer.waitForURL(/\/ar\/cart$/);
    await customer.getByRole("link", { name: "إتمام الطلب" }).click();
    await fillCheckout(customer, email, AR);
    await customer.getByRole("button", { name: "الدفع الآمن" }).click();
    await expectPaymobCheckout(customer);
    const order = await latestOrder(email);
    expect(order.status).toBe("pending");

    await signIn(page, "owner");
    await markPaid(page, order.id);
    await expect(page.locator("#main").getByText("مدفوع").first()).toBeVisible();

    await signInByEmail(customer, request, email, "/account/downloads");
    await customer.waitForURL(/\/ar\/account\/downloads$/);
    await expect(
      customer.locator("#main").getByRole("link", { name: "تحميل", exact: true }),
    ).toHaveCount(1);
    await customer.context().close();
  });

  test("a meeting link added to a booking reaches the customer", async ({
    page,
    browser,
    baseURL,
    request,
  }) => {
    const customer = await customerPage(browser, baseURL as string);
    await freshIp(customer);
    const email = uniqueEmail("admin-book");
    await customer.goto("/ar/consultation#book");
    const book = customer.locator("#book");
    const days = book.getByRole("button", { pressed: false });
    if ((await days.count()) > 3) await days.nth(3 + Math.floor(Math.random() * 3)).click();
    const times = book.locator("input[name='slot']");
    await times.nth(Math.floor(Math.random() * (await times.count()))).check({ force: true });
    await fillCheckout(customer, email, AR);
    await visible(customer.getByLabel("موضوع الاستشارة")).fill("اختبار رابط الاجتماع");
    await customer.getByRole("button", { name: "احجز وادفع" }).click();
    await expectPaymobCheckout(customer);
    await customer.context().close();
    const order = await latestOrder(email);

    // Paid by hand: the held slot is confirmed by the same fulfilment as a webhook.
    await signIn(page, "owner");
    await markPaid(page, order.id);
    const [booking] = await query<{ id: string; status: string }>(
      "SELECT id, status FROM bookings WHERE order_id = ?",
      [order.id],
    );
    expect(booking?.status).toBe("confirmed");

    const link = `https://meet.example.test/${crypto.randomUUID().slice(0, 8)}`;
    await page.goto(`/admin/bookings/${booking!.id}`);
    await visible(page.getByLabel("رابط الاجتماع")).fill(link);
    await page.getByRole("button", { name: "حفظ وإرسال" }).click();
    await expect(page.getByText("حُفظ الرابط وأُرسل للعميل")).toBeVisible();

    const mail = await waitForMail(request, email, new RegExp(`تحديث على حجزك ${order.number}`));
    expect(mail.Attachments).toBe(1); // the updated .ics
    const full = (await (
      await request.get(`http://localhost:8025/api/v1/message/${mail.ID}`)
    ).json()) as {
      Text: string;
    };
    expect(full.Text).toContain(link);
  });

  test("an editor cannot see or open orders", async ({ page }) => {
    await signIn(page, "editor");
    const nav = page.getByRole("navigation", { name: "أقسام لوحة التحكم" }).locator("visible=true");
    await expect(nav.getByRole("link", { name: "المنتجات" })).toBeVisible();
    for (const name of ["الطلبات", "العملاء", "الكوبونات", "الإعدادات", "الفريق"]) {
      await expect(nav.getByRole("link", { name })).toHaveCount(0);
    }
    for (const path of ["/admin/orders", "/admin/customers", "/admin/settings", "/admin/team"]) {
      await page.goto(path);
      await page.waitForURL(/\/admin\?error=forbidden$/);
      await expect(page.getByText("ليست لديك صلاحية لهذه الصفحة")).toBeVisible();
    }
    const exported = await page.request.get("/api/admin/export?kind=orders");
    expect(exported.status()).toBe(403);
  });
});

const AXE_SCREENS = [
  "/admin",
  "/admin/products",
  "/admin/orders",
  "/admin/bookings",
  "/admin/coupons",
  "/admin/content",
  "/admin/settings",
  "/admin/team",
  "/admin/audit",
];

test.describe("admin accessibility", () => {
  test("login screen", async ({ page }) => {
    await page.goto("/admin/login");
    await page.waitForLoadState("networkidle");
    const { violations } = await new AxeBuilder({ page })
      .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"])
      .analyze();
    expect(violations.map((v) => `${v.id} ${v.nodes[0]?.target.join(" ")}`)).toEqual([]);
  });

  for (const theme of ["light", "dark"] as const) {
    test(`main screens (${theme})`, async ({ page }) => {
      // The admin theme lives in localStorage, applied before paint.
      await page.addInitScript((t) => localStorage.setItem("hq-admin-theme", t), theme);
      await signIn(page, "owner");
      const problems: string[] = [];
      for (const url of AXE_SCREENS) {
        await page.goto(url);
        await page.waitForLoadState("networkidle");
        const { violations } = await new AxeBuilder({ page })
          .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"])
          .analyze();
        problems.push(
          ...violations.map(
            (v) =>
              `${url} ${v.impact} ${v.id}: ${v.help} (${v.nodes.length}) ${v.nodes[0]?.target.join(" ")}`,
          ),
        );
      }
      expect(problems).toEqual([]);
    });
  }
});
