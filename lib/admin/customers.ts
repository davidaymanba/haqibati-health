import "server-only";

import { desc, eq } from "drizzle-orm";
import { headers } from "next/headers";

import { db } from "@/db";
import { orders, user } from "@/db/schema";
import { auth } from "@/lib/auth/auth";

import { type AdminContext, AdminError } from "./action";
import { audit } from "./audit";

/**
 * Sends a customer a fresh sign-in link (§8 Customers), in the language of their latest order.
 * Customers only: staff must sign in with password + 2FA, and Better Auth's sender refuses them too.
 */
export async function resendMagicLink(userId: string, ctx: AdminContext) {
  const [customer] = await db
    .select({ email: user.email, role: user.role })
    .from(user)
    .where(eq(user.id, userId));
  if (!customer) throw new AdminError("notFound");
  if (customer.role !== "customer") throw new AdminError("forbidden");
  const locale = await latestLocale(userId);
  await auth.api.signInMagicLink({
    body: { email: customer.email, callbackURL: `/${locale}/account`, metadata: { locale } },
    headers: await headers(),
  });
  await audit(db, ctx, { action: "customer.magic_link", entity: "customer", entityId: userId });
}

async function latestLocale(userId: string): Promise<"ar" | "en"> {
  const [row] = await db
    .select({ locale: orders.locale })
    .from(orders)
    .where(eq(orders.userId, userId))
    .orderBy(desc(orders.createdAt))
    .limit(1);
  return row?.locale === "en" ? "en" : "ar";
}
