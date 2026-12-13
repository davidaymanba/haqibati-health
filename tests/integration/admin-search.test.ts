import { eq, inArray } from "drizzle-orm";
import { afterAll, describe, expect, it, vi } from "vitest";

vi.mock("next/headers", async () => (await import("../helpers/admin")).mockModules().headers);
vi.mock("next/cache", async () => (await import("../helpers/admin")).mockModules().cache);
vi.mock("next/server", async (importOriginal) =>
  (await import("../helpers/admin")).serverMock(importOriginal),
);
vi.mock("@/lib/auth/auth", async () => (await import("../helpers/admin")).mockModules().auth);

import { GET } from "@/app/api/admin/search/route";
import { db, pool } from "@/db";
import { orderItems, orders, user } from "@/db/schema";
import { createOrder } from "@/lib/commerce/orders";
import type { SearchHit } from "@/lib/admin/search-types";

import { cleanupAdminUsers, signInAs, signOut } from "../helpers/admin";
import { cleanupFixtures, makeProduct } from "../helpers/commerce";

const tag = `srch${crypto.randomUUID().slice(0, 6)}`;
const orderIds: string[] = [];
const customerIds: string[] = [];

async function search(q: string) {
  const res = await GET(
    new Request(`http://localhost/api/admin/search?q=${encodeURIComponent(q)}`),
  );
  return { status: res.status, hits: ((await res.json()) as { hits: SearchHit[] }).hits };
}

async function fixtures() {
  const kit = await makeProduct("kit", 29900);
  const email = `${tag}@example.test`;
  const result = await createOrder({
    locale: "ar",
    name: "عميل",
    email,
    phone: "+966554889296",
    userId: null,
    lines: [kit],
  });
  if (!result.ok) throw new Error(result.error);
  orderIds.push(result.order.id);
  const id = crypto.randomUUID();
  await db.insert(user).values({ id, name: "عميل", email, role: "customer", emailVerified: true });
  customerIds.push(id);
  return { kit };
}

afterAll(async () => {
  if (orderIds.length) {
    await db.delete(orderItems).where(inArray(orderItems.orderId, orderIds));
    await db.delete(orders).where(inArray(orders.id, orderIds));
  }
  if (customerIds.length) await db.delete(user).where(inArray(user.id, customerIds));
  await cleanupFixtures();
  await cleanupAdminUsers();
  await pool.end();
});

describe("command palette search", () => {
  it("refuses anonymous visitors and staff without 2FA", async () => {
    signOut();
    expect((await search(tag)).status).toBe(403);
    await signInAs("owner", { twoFactor: false });
    expect((await search(tag)).status).toBe(403);
  });

  it("returns only what the role may open", async () => {
    const { kit } = await fixtures();

    await signInAs("owner");
    const owner = await search(tag);
    expect(owner.status).toBe(200);
    expect(new Set(owner.hits.map((h) => h.kind))).toEqual(new Set(["order", "customer"]));
    const bySlug = await search(kit.slug);
    expect(bySlug.hits).toEqual([expect.objectContaining({ kind: "product", subtitle: kit.slug })]);

    // Editors manage the catalogue only: no orders, no customers, even on an exact match.
    await signInAs("editor");
    expect((await search(tag)).hits).toEqual([]);
    expect((await search(kit.slug)).hits.map((h) => h.kind)).toEqual(["product"]);

    // Admins see orders and customers too; staff accounts never appear as customers.
    await signInAs("admin");
    const admin = await search(tag);
    expect(admin.hits.some((h) => h.kind === "customer")).toBe(true);
    const [staff] = await db.select().from(user).where(eq(user.role, "admin")).limit(1);
    expect((await search(staff!.email)).hits.filter((h) => h.kind === "customer")).toEqual([]);
  });

  it("ignores one-letter queries", async () => {
    await signInAs("owner");
    expect(await search("a")).toEqual({ status: 200, hits: [] });
  });
});
