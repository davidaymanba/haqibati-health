import { eq } from "drizzle-orm";

import { db } from "@/db";
import { categories, productFiles, products } from "@/db/schema";
import type { OrderLineInput } from "@/lib/commerce/orders";
import { signHmac, processedHmacString } from "@/lib/paymob/hmac";

/** Test fixtures for commerce: each call makes uniquely named rows, so tests don't collide. */

let categoryId: string | undefined;

async function testCategory() {
  if (categoryId) return categoryId;
  const slug = "test-commerce";
  const [existing] = await db.select().from(categories).where(eq(categories.slug, slug)).limit(1);
  if (existing) return (categoryId = existing.id);
  categoryId = crypto.randomUUID();
  await db.insert(categories).values({ id: categoryId, slug, nameAr: "اختبار", family: "aha" });
  return categoryId;
}

export async function makeProduct(
  type: OrderLineInput["type"],
  price: number,
  options: { files?: number } = {},
): Promise<OrderLineInput> {
  const id = crypto.randomUUID();
  const slug = `t-${type}-${id.slice(0, 8)}`;
  await db.insert(products).values({
    id,
    slug,
    type,
    categoryId: await testCategory(),
    titleAr: `منتج ${slug}`,
    titleEn: `Product ${slug}`,
    regularPrice: price,
    status: "published",
  });
  for (let i = 0; i < (options.files ?? 0); i++) {
    await db.insert(productFiles).values({
      productId: id,
      r2Key: `test/${id}/${i}.pdf`,
      filename: `file-${i}.pdf`,
      size: 1234,
      mime: "application/pdf",
    });
  }
  return {
    productId: id,
    slug,
    type,
    titleAr: `منتج ${slug}`,
    titleEn: `Product ${slug}`,
    unitPrice: price,
  };
}

export function uniqueEmail(prefix = "buyer") {
  return `${prefix}-${crypto.randomUUID().slice(0, 8)}@example.test`;
}

let txnCounter = 900_000;

/** A Paymob transaction processed callback for an order, signed with the test HMAC secret. */
export function paymobCallback(
  order: { id: string; total: number },
  overrides: Partial<{
    success: boolean;
    pending: boolean;
    is_refunded: boolean;
    is_voided: boolean;
    amount_cents: number;
    currency: string;
    id: number;
  }> = {},
) {
  const obj = {
    id: overrides.id ?? ++txnCounter,
    pending: overrides.pending ?? false,
    amount_cents: overrides.amount_cents ?? order.total,
    success: overrides.success ?? true,
    is_auth: false,
    is_capture: false,
    is_standalone_payment: true,
    is_voided: overrides.is_voided ?? false,
    is_refunded: overrides.is_refunded ?? false,
    is_3d_secure: true,
    integration_id: 111,
    profile_id: 1,
    has_parent_transaction: false,
    order: { id: 555_000 + txnCounter, merchant_order_id: order.id },
    created_at: "2026-12-11T15:00:00.000000+03:00",
    currency: overrides.currency ?? "SAR",
    error_occured: false,
    owner: 42,
    source_data: { type: "card", pan: "2346", sub_type: "MasterCard" },
  };
  const hmac = signHmac(processedHmacString(obj), process.env.PAYMOB_HMAC_SECRET!);
  return { body: { type: "TRANSACTION", obj }, hmac };
}
