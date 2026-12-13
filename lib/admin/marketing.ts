import "server-only";

import { eq, inArray } from "drizzle-orm";
import type { z } from "zod";

import { db } from "@/db";
import { coupons, orders, products, redirects } from "@/db/schema";
import { isDuplicateKey } from "@/db/tx";
import { addDays, riyadhToUtc } from "@/lib/booking/time";
import { sarToHalalas } from "@/lib/money";
import { planRedirect } from "@/lib/redirects/graph";
import { invalidateRedirects } from "@/lib/redirects/store";
import type {
  couponActiveSchema,
  couponSchema,
  redirectSchema,
} from "@/lib/validation/admin/marketing";

import { type AdminContext, AdminError } from "./action";
import { audit, diffOf } from "./audit";

/**
 * Coupons and redirects (§8). Coupon rules are applied at checkout by lib/commerce/pricing.ts;
 * here they are only stored. A used coupon is never deleted (orders keep the reference for
 * reports): it is deactivated instead.
 */

// ── Coupons ─────────────────────────────────────────────────────────────────

type CouponValues = z.output<typeof couponSchema>;

function couponRow(v: CouponValues) {
  return {
    code: v.code,
    type: v.type,
    value: v.type === "percent" ? Number(v.value) : sarToHalalas(v.value),
    minTotal: v.minTotal,
    maxUses: v.maxUses,
    startsAt: v.startsOn ? riyadhToUtc(v.startsOn, 0) : null,
    // Valid through the whole Riyadh day.
    endsAt: v.endsOn ? new Date(riyadhToUtc(addDays(v.endsOn, 1), 0).getTime() - 1) : null,
    productScope: v.productScope.length > 0 ? [...new Set(v.productScope)] : null,
    isActive: v.isActive,
  };
}

export async function saveCoupon(input: CouponValues, ctx: AdminContext) {
  const values = couponRow(input);
  try {
    return await db.transaction(async (tx) => {
      if (values.productScope) {
        const found = await tx
          .select({ id: products.id })
          .from(products)
          .where(inArray(products.id, values.productScope));
        if (found.length !== values.productScope.length) throw new AdminError("invalid");
      }
      if (!input.id) {
        const id = crypto.randomUUID();
        await tx.insert(coupons).values({ id, ...values });
        await audit(tx, ctx, {
          action: "coupon.create",
          entity: "coupon",
          entityId: id,
          diff: { code: [null, values.code] },
        });
        return { id };
      }
      const [before] = await tx
        .select()
        .from(coupons)
        .where(eq(coupons.id, input.id))
        .for("update");
      if (!before) throw new AdminError("notFound");
      // The code of a used coupon is part of order history: it stays.
      if (before.usedCount > 0 && before.code !== values.code) {
        throw new AdminError("invalid", { code: ["codeLocked"] });
      }
      await tx.update(coupons).set(values).where(eq(coupons.id, input.id));
      await audit(tx, ctx, {
        action: "coupon.update",
        entity: "coupon",
        entityId: input.id,
        diff: diffOf(before, values),
      });
      return { id: input.id };
    });
  } catch (error) {
    if (isDuplicateKey(error)) throw new AdminError("invalid", { code: ["taken"] });
    throw error;
  }
}

export async function setCouponActive(
  input: z.output<typeof couponActiveSchema>,
  ctx: AdminContext,
) {
  await db.transaction(async (tx) => {
    const [row] = await tx
      .select({ isActive: coupons.isActive })
      .from(coupons)
      .where(eq(coupons.id, input.id));
    if (!row) throw new AdminError("notFound");
    await tx.update(coupons).set({ isActive: input.isActive }).where(eq(coupons.id, input.id));
    await audit(tx, ctx, {
      action: "coupon.active",
      entity: "coupon",
      entityId: input.id,
      diff: { isActive: [row.isActive, input.isActive] },
    });
  });
}

/** Deletes an unused coupon. Used ones (or ones on any order) → "inUse": deactivate instead. */
export async function deleteCoupon(id: string, ctx: AdminContext) {
  await db.transaction(async (tx) => {
    const [row] = await tx.select().from(coupons).where(eq(coupons.id, id)).for("update");
    if (!row) throw new AdminError("notFound");
    const [onOrder] = await tx
      .select({ id: orders.id })
      .from(orders)
      .where(eq(orders.couponId, id))
      .limit(1);
    if (row.usedCount > 0 || onOrder) throw new AdminError("inUse");
    await tx.delete(coupons).where(eq(coupons.id, id));
    await audit(tx, ctx, {
      action: "coupon.delete",
      entity: "coupon",
      entityId: id,
      diff: { code: [row.code, null] },
    });
  });
}

// ── Redirects ───────────────────────────────────────────────────────────────

/**
 * Creates or edits a redirect. Self-redirects and loops are refused; chains are flattened
 * (the target is resolved to its final destination, and rows that pointed at this source
 * are re-pointed). proxy.ts picks the change up on its next table load.
 */
export async function saveRedirect(input: z.output<typeof redirectSchema>, ctx: AdminContext) {
  try {
    const result = await db.transaction(async (tx) => {
      // The table is small (legacy URLs); lock it whole so two edits cannot form a loop.
      const rows = await tx
        .select({
          id: redirects.id,
          fromPath: redirects.fromPath,
          toPath: redirects.toPath,
          code: redirects.code,
        })
        .from(redirects)
        .for("update");
      const before = input.id ? rows.find((r) => r.id === input.id) : undefined;
      if (input.id && !before) throw new AdminError("notFound");
      const plan = planRedirect(rows, input);
      if (!plan.ok) {
        throw new AdminError(
          "invalid",
          plan.error === "taken" ? { fromPath: ["taken"] } : { toPath: [plan.error] },
        );
      }
      const values = { fromPath: input.fromPath, toPath: plan.toPath, code: input.code };
      let id = input.id;
      if (id) {
        await tx.update(redirects).set(values).where(eq(redirects.id, id));
      } else {
        id = crypto.randomUUID();
        await tx.insert(redirects).values({ id, ...values });
      }
      if (plan.repoint.length > 0) {
        await tx
          .update(redirects)
          .set({ toPath: plan.toPath })
          .where(inArray(redirects.id, plan.repoint));
      }
      await audit(tx, ctx, {
        action: input.id ? "redirect.update" : "redirect.create",
        entity: "redirect",
        entityId: id,
        diff: before
          ? diffOf(before, values)
          : { fromPath: [null, values.fromPath], toPath: [null, values.toPath] },
      });
      return { id, toPath: plan.toPath, repointed: plan.repoint.length };
    });
    invalidateRedirects();
    return result;
  } catch (error) {
    if (isDuplicateKey(error)) throw new AdminError("invalid", { fromPath: ["taken"] });
    throw error;
  }
}

export async function deleteRedirect(id: string, ctx: AdminContext) {
  await db.transaction(async (tx) => {
    const [row] = await tx.select().from(redirects).where(eq(redirects.id, id));
    if (!row) throw new AdminError("notFound");
    await tx.delete(redirects).where(eq(redirects.id, id));
    await audit(tx, ctx, {
      action: "redirect.delete",
      entity: "redirect",
      entityId: id,
      diff: { fromPath: [row.fromPath, null], toPath: [row.toPath, null] },
    });
  });
  invalidateRedirects();
}
