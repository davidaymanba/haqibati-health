import "server-only";

import { randomBytes } from "node:crypto";

import { and, asc, eq, inArray, isNull } from "drizzle-orm";
import { cookies } from "next/headers";
import { connection } from "next/server";

import { db } from "@/db";
import { cartItems, carts, products } from "@/db/schema";
import { getSession } from "@/lib/auth/guards";
import { env } from "@/lib/env";

import { ownedProductIds } from "./library";
import { unitPriceOf } from "./pricing";

/**
 * Server-side cart (§6): a guest cart is keyed by an opaque httpOnly cookie; a signed-in
 * customer's cart is keyed by user id. When a signed-in customer still carries a guest cookie,
 * the guest cart is merged into theirs on the next read ("lazy merge"), so no auth hook is needed.
 *
 * Digital goods: quantity is always 1. Consultations are never in the cart (they are booked).
 */

export const CART_COOKIE = "hq_cart";
const COOKIE_MAX_AGE = 60 * 60 * 24 * 60; // 60 days

/** Product types that can be bought through the cart. */
export const CART_TYPES = ["kit", "file", "video", "service", "free"] as const;

export type CartLine = {
  itemId: string;
  productId: string;
  slug: string;
  type: (typeof products.$inferSelect)["type"];
  titleAr: string;
  titleEn: string | null;
  unitPrice: number;
  qty: 1;
};

export type Cart = { id: string; lines: CartLine[] };

async function guestToken(): Promise<string | undefined> {
  const value = (await cookies()).get(CART_COOKIE)?.value;
  return value && /^[A-Za-z0-9_-]{20,64}$/.test(value) ? value : undefined;
}

async function cartByToken(token: string) {
  const [row] = await db.select().from(carts).where(eq(carts.token, token)).limit(1);
  return row;
}

async function cartByUser(userId: string) {
  const [row] = await db
    .select()
    .from(carts)
    .where(eq(carts.userId, userId))
    .orderBy(asc(carts.createdAt))
    .limit(1);
  return row;
}

/** Moves the guest cart's items into the user's cart and deletes the guest cart. Idempotent. */
export async function mergeGuestCart(guestCartId: string, userCartId: string): Promise<void> {
  if (guestCartId === userCartId) return;
  await db.transaction(async (tx) => {
    const items = await tx
      .select({ productId: cartItems.productId })
      .from(cartItems)
      .where(eq(cartItems.cartId, guestCartId));
    if (items.length > 0) {
      await tx
        .insert(cartItems)
        .ignore()
        .values(items.map((i) => ({ cartId: userCartId, productId: i.productId, qty: 1 })));
    }
    await tx.delete(carts).where(eq(carts.id, guestCartId));
  });
}

/**
 * Finds the current cart without creating one (safe in Server Components: sets no cookie).
 * Merges a leftover guest cart into the signed-in user's cart.
 */
export async function findCart(): Promise<{ id: string } | null> {
  // Per-visitor data: keep it out of every prerender, including runtime prefetches (where
  // cookies exist but the MySQL driver's clock reads are not allowed).
  await connection();
  const [session, token] = await Promise.all([getSession(), guestToken()]);
  const guest = token ? await cartByToken(token) : undefined;
  if (!session) return guest && !guest.userId ? guest : null;

  const userId = session.user.id;
  const mine = await cartByUser(userId);
  if (guest && guest.id !== mine?.id) {
    if (!mine) {
      // Adopt the guest cart: it becomes the user's cart.
      if (!guest.userId) {
        await db
          .update(carts)
          .set({ userId })
          .where(and(eq(carts.id, guest.id), isNull(carts.userId)));
        return guest;
      }
    } else if (!guest.userId || guest.userId === userId) {
      await mergeGuestCart(guest.id, mine.id);
    }
  }
  return mine ?? null;
}

/** Finds or creates the cart. Only from Server Actions / Route Handlers (may set the cookie). */
export async function ensureCart(): Promise<{ id: string }> {
  const found = await findCart();
  if (found) return found;
  const session = await getSession();
  const token = randomBytes(24).toString("base64url");
  const id = crypto.randomUUID();
  await db.insert(carts).values({ id, token, userId: session?.user.id ?? null });
  if (!session) {
    (await cookies()).set(CART_COOKIE, token, {
      httpOnly: true,
      sameSite: "lax",
      secure: env.NODE_ENV === "production",
      path: "/",
      maxAge: COOKIE_MAX_AGE,
    });
  }
  return { id };
}

/**
 * Lines with live prices. Products that are no longer purchasable, or that the signed-in
 * customer already owns, are dropped from the cart.
 */
export async function cartLines(cartId: string): Promise<CartLine[]> {
  const session = await getSession();
  const owned = session ? await ownedProductIds(session.user.id) : new Set<string>();
  const rows = await db
    .select({
      itemId: cartItems.id,
      productId: products.id,
      slug: products.slug,
      type: products.type,
      status: products.status,
      titleAr: products.titleAr,
      titleEn: products.titleEn,
      regularPrice: products.regularPrice,
      salePrice: products.salePrice,
    })
    .from(cartItems)
    .innerJoin(products, eq(products.id, cartItems.productId))
    .where(eq(cartItems.cartId, cartId))
    .orderBy(asc(cartItems.createdAt));

  const stale = rows.filter(
    (r) =>
      r.status !== "published" ||
      !(CART_TYPES as readonly string[]).includes(r.type) ||
      owned.has(r.productId),
  );
  if (stale.length > 0) {
    await db.delete(cartItems).where(
      inArray(
        cartItems.id,
        stale.map((r) => r.itemId),
      ),
    );
  }
  return rows
    .filter((r) => !stale.includes(r))
    .map((r) => ({
      itemId: r.itemId,
      productId: r.productId,
      slug: r.slug,
      type: r.type,
      titleAr: r.titleAr,
      titleEn: r.titleEn,
      unitPrice: unitPriceOf(r),
      qty: 1 as const,
    }));
}

export async function getCart(): Promise<Cart | null> {
  const cart = await findCart();
  return cart ? { id: cart.id, lines: await cartLines(cart.id) } : null;
}

export async function cartCount(): Promise<number> {
  const cart = await findCart();
  return cart ? (await cartLines(cart.id)).length : 0;
}

export type AddResult = { ok: true } | { ok: false; error: "notFound" | "notPurchasable" };

export async function addProduct(slug: string): Promise<AddResult> {
  const [product] = await db
    .select({ id: products.id, type: products.type, status: products.status })
    .from(products)
    .where(eq(products.slug, slug))
    .limit(1);
  if (!product || product.status !== "published") return { ok: false, error: "notFound" };
  if (!(CART_TYPES as readonly string[]).includes(product.type)) {
    return { ok: false, error: "notPurchasable" };
  }
  const cart = await ensureCart();
  await db.insert(cartItems).ignore().values({ cartId: cart.id, productId: product.id, qty: 1 });
  return { ok: true };
}

export async function removeItem(itemId: string): Promise<void> {
  const cart = await findCart();
  if (!cart) return;
  await db.delete(cartItems).where(and(eq(cartItems.id, itemId), eq(cartItems.cartId, cart.id)));
}

/** Removes purchased products from a cart (after the order is created). */
export async function removeProducts(cartId: string, productIds: string[]): Promise<void> {
  if (productIds.length === 0) return;
  await db
    .delete(cartItems)
    .where(and(eq(cartItems.cartId, cartId), inArray(cartItems.productId, productIds)));
}
