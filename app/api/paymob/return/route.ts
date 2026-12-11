import { and, eq, inArray } from "drizzle-orm";
import { cookies } from "next/headers";
import { z } from "zod";

import { db } from "@/db";
import { cartItems, carts, orderItems } from "@/db/schema";
import { getPathname } from "@/i18n/navigation";
import { routing } from "@/i18n/routing";
import { CART_COOKIE } from "@/lib/commerce/cart";
import { paymobConfig } from "@/lib/paymob/config";
import { responseHmacString, verifyHmac } from "@/lib/paymob/hmac";
import { absoluteUrl } from "@/lib/seo/urls";

/**
 * Paymob transaction response callback (the customer's browser comes back here). It only
 * chooses which page to show: it never changes the order (§7.2, the webhook does that). It
 * also takes the bought products out of a guest's cart cookie on success.
 */
export async function GET(request: Request) {
  const params = new URL(request.url).searchParams;
  const locale = routing.locales.find((l) => l === params.get("lang")) ?? routing.defaultLocale;
  const ref = z.uuid().safeParse(params.get("ref"));
  if (!ref.success) {
    return Response.redirect(absoluteUrl(getPathname({ href: "/cart", locale })), 303);
  }

  let succeeded = false;
  try {
    const { hmacSecret } = paymobConfig();
    succeeded =
      verifyHmac(responseHmacString(params), params.get("hmac"), hmacSecret) &&
      params.get("success") === "true";
  } catch {
    succeeded = false;
  }

  if (succeeded) {
    const token = (await cookies()).get(CART_COOKIE)?.value;
    if (token) {
      const [cart] = await db
        .select({ id: carts.id })
        .from(carts)
        .where(eq(carts.token, token))
        .limit(1);
      const bought = await db
        .select({ productId: orderItems.productId })
        .from(orderItems)
        .where(eq(orderItems.orderId, ref.data));
      const ids = bought.flatMap((b) => (b.productId ? [b.productId] : []));
      if (cart && ids.length > 0) {
        await db
          .delete(cartItems)
          .where(and(eq(cartItems.cartId, cart.id), inArray(cartItems.productId, ids)));
      }
    }
  }

  const href = succeeded ? `/checkout/success?ref=${ref.data}` : `/checkout/failed?ref=${ref.data}`;
  return Response.redirect(absoluteUrl(getPathname({ href, locale })), 303);
}
