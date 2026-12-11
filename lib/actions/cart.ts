"use server";

import { redirect } from "@/i18n/navigation";
import { addProduct, removeItem } from "@/lib/commerce/cart";
import { idSchema, slugSchema } from "@/lib/validation/commerce";
import { localeSchema } from "@/lib/validation/site";

/**
 * Cart form actions. They work without JavaScript (plain <form action>). The locale is
 * passed explicitly: next/root-params is not available in Server Actions (CLAUDE.md).
 */

export async function addToCartAction(locale: string, slug: string): Promise<void> {
  const lang = localeSchema.parse(locale);
  const parsed = slugSchema.safeParse(slug);
  const result = parsed.success ? await addProduct(parsed.data) : { ok: false as const };
  redirect({ href: result.ok ? "/cart" : "/shop", locale: lang });
}

export async function removeFromCartAction(locale: string, itemId: string): Promise<void> {
  const lang = localeSchema.parse(locale);
  const parsed = idSchema.safeParse(itemId);
  if (parsed.success) await removeItem(parsed.data);
  redirect({ href: "/cart", locale: lang });
}
