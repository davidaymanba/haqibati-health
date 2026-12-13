import { eq, inArray, like } from "drizzle-orm";
import { NextRequest } from "next/server";
import { afterAll, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("next/headers", async () => (await import("../helpers/admin")).mockModules().headers);
vi.mock("next/cache", async () => (await import("../helpers/admin")).mockModules().cache);
vi.mock("next/server", async (importOriginal) =>
  (await import("../helpers/admin")).serverMock(importOriginal),
);
vi.mock("@/lib/auth/auth", async () => (await import("../helpers/admin")).mockModules().auth);

import { db, pool } from "@/db";
import { auditLog, coupons, orders, redirects } from "@/db/schema";
import {
  deleteCouponAction,
  deleteRedirectAction,
  saveCouponAction,
  saveRedirectAction,
} from "@/lib/actions/admin/marketing";
import { createOrder } from "@/lib/commerce/orders";
import proxy from "@/proxy";

import { cleanupAdminUsers, signInAs, signOut } from "../helpers/admin";
import { cleanupFixtures, makeProduct, uniqueEmail } from "../helpers/commerce";

const tag = crypto.randomUUID().slice(0, 6).toUpperCase();
const code = (name: string) => `T${tag}-${name}`;
const path = (p: string) => `/test-admin-${tag.toLowerCase()}${p}`;
const orderIds: string[] = [];

const baseCoupon = {
  type: "percent" as const,
  value: "10",
  minTotal: "",
  maxUses: "",
  startsOn: "",
  endsOn: "",
  productScope: [] as string[],
  isActive: true,
};

beforeEach(() => signOut());

afterAll(async () => {
  if (orderIds.length) await db.delete(orders).where(inArray(orders.id, orderIds));
  await db.delete(coupons).where(like(coupons.code, `T${tag}-%`));
  await db.delete(redirects).where(like(redirects.fromPath, `/test-admin-${tag.toLowerCase()}%`));
  await cleanupFixtures();
  await cleanupAdminUsers();
  await pool.end();
});

describe("coupons", () => {
  it("is admin-only", async () => {
    await signInAs("editor");
    expect(await saveCouponAction({ ...baseCoupon, code: code("ED") })).toEqual({
      ok: false,
      error: "forbidden",
    });
  });

  it("stores amounts in halalas and day ranges in Riyadh time", async () => {
    await signInAs("admin");
    const kit = await makeProduct("kit", 29900);
    const result = await saveCouponAction({
      ...baseCoupon,
      code: code("fixed").toLowerCase(),
      type: "fixed",
      value: "٢٥٫٥",
      minTotal: "100",
      maxUses: "٥٠",
      startsOn: "2027-01-01",
      endsOn: "2027-01-31",
      productScope: [kit.productId],
    });
    expect(result.ok).toBe(true);
    const [row] = await db
      .select()
      .from(coupons)
      .where(eq(coupons.code, code("FIXED")));
    expect(row).toMatchObject({
      type: "fixed",
      value: 2550,
      minTotal: 10000,
      maxUses: 50,
      productScope: [kit.productId],
    });
    expect(row!.startsAt!.toISOString()).toBe("2026-12-31T21:00:00.000Z");
    expect(row!.endsAt!.toISOString()).toBe("2027-01-31T20:59:59.999Z");
    const [entry] = await db.select().from(auditLog).where(eq(auditLog.entityId, row!.id));
    expect(entry?.action).toBe("coupon.create");
  });

  it("validates the value for its type and refuses duplicate codes", async () => {
    await signInAs("admin");
    expect(await saveCouponAction({ ...baseCoupon, code: code("P"), value: "120" })).toMatchObject({
      ok: false,
      fieldErrors: { value: ["percent"] },
    });
    expect(
      await saveCouponAction({
        ...baseCoupon,
        code: code("D"),
        startsOn: "2027-02-02",
        endsOn: "2027-02-01",
      }),
    ).toMatchObject({ ok: false, fieldErrors: { endsOn: ["dateOrder"] } });
    expect((await saveCouponAction({ ...baseCoupon, code: code("DUP") })).ok).toBe(true);
    expect(await saveCouponAction({ ...baseCoupon, code: code("dup") })).toMatchObject({
      ok: false,
      error: "invalid",
      fieldErrors: { code: ["taken"] },
    });
  });

  it("keeps used coupons: no delete, no code change", async () => {
    await signInAs("admin");
    const saved = await saveCouponAction({ ...baseCoupon, code: code("USED") });
    if (!saved.ok) throw new Error(saved.error);
    const kit = await makeProduct("kit", 29900);
    const order = await createOrder({
      locale: "ar",
      name: "عميل",
      email: uniqueEmail("coupon"),
      phone: null,
      userId: null,
      lines: [kit],
      couponCode: code("USED"),
    });
    if (!order.ok) throw new Error(order.error);
    orderIds.push(order.order.id);
    expect(await deleteCouponAction({ id: saved.data.id })).toMatchObject({
      ok: false,
      error: "inUse",
    });
    await db.update(coupons).set({ usedCount: 1 }).where(eq(coupons.id, saved.data.id));
    expect(
      await saveCouponAction({ ...baseCoupon, id: saved.data.id, code: code("RENAMED") }),
    ).toMatchObject({ ok: false, fieldErrors: { code: ["codeLocked"] } });

    const unused = await saveCouponAction({ ...baseCoupon, code: code("GONE") });
    if (!unused.ok) throw new Error(unused.error);
    expect(await deleteCouponAction({ id: unused.data.id })).toEqual({ ok: true, data: undefined });
  });
});

describe("redirects", () => {
  const call = (p: string) => proxy(new NextRequest(new URL(p, "http://localhost:3002")));

  it("editors cannot manage redirects", async () => {
    await signInAs("editor");
    expect(await saveRedirectAction({ fromPath: path("/e"), toPath: "/ar", code: 301 })).toEqual({
      ok: false,
      error: "forbidden",
    });
  });

  it("saves a redirect that the proxy serves right away", async () => {
    await signInAs("admin");
    const saved = await saveRedirectAction({
      fromPath: path("/old"),
      toPath: "/ar/about",
      code: 301,
    });
    expect(saved).toMatchObject({ ok: true, data: { toPath: "/ar/about", repointed: 0 } });
    const res = await call(path("/old"));
    expect(res.status).toBe(301);
    expect(res.headers.get("location")).toBe("http://localhost:3002/ar/about");
  });

  it("refuses self-redirects, loops and reserved paths", async () => {
    await signInAs("admin");
    expect(
      await saveRedirectAction({ fromPath: path("/a"), toPath: path("/a/"), code: 301 }),
    ).toMatchObject({ ok: false, fieldErrors: { toPath: ["self"] } });
    expect(
      (await saveRedirectAction({ fromPath: path("/b"), toPath: path("/c"), code: 301 })).ok,
    ).toBe(true);
    expect(
      await saveRedirectAction({ fromPath: path("/c"), toPath: path("/b"), code: 301 }),
    ).toMatchObject({ ok: false, fieldErrors: { toPath: ["loop"] } });
    expect(
      await saveRedirectAction({ fromPath: "/admin/orders", toPath: "/ar", code: 301 }),
    ).toMatchObject({ ok: false, fieldErrors: { fromPath: ["reservedPath"] } });
    expect(
      await saveRedirectAction({ fromPath: path("/d"), toPath: "//evil.test", code: 301 }),
    ).toMatchObject({ ok: false, fieldErrors: { toPath: ["target"] } });
  });

  it("flattens chains in both directions", async () => {
    await signInAs("admin");
    // /p1 → /p2, then /p2 → /ar/shop: /p1 is re-pointed to /ar/shop.
    expect(
      (await saveRedirectAction({ fromPath: path("/p1"), toPath: path("/p2"), code: 301 })).ok,
    ).toBe(true);
    expect(
      await saveRedirectAction({ fromPath: path("/p2"), toPath: "/ar/shop", code: 301 }),
    ).toMatchObject({ ok: true, data: { repointed: 1 } });
    // /p0 → /p1 is stored as /p0 → /ar/shop.
    expect(
      await saveRedirectAction({ fromPath: path("/p0"), toPath: path("/p1"), code: 301 }),
    ).toMatchObject({ ok: true, data: { toPath: "/ar/shop" } });
    const rows = await db
      .select({ fromPath: redirects.fromPath, toPath: redirects.toPath, id: redirects.id })
      .from(redirects)
      .where(like(redirects.fromPath, `${path("/p")}%`));
    expect(rows.every((r) => r.toPath === "/ar/shop")).toBe(true);

    const p0 = rows.find((r) => r.fromPath === path("/p0"))!;
    expect(await deleteRedirectAction({ id: p0.id })).toEqual({ ok: true, data: undefined });
    expect((await call(path("/p0"))).status).not.toBe(301);
  });
});
