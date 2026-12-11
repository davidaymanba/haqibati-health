import { drizzleAdapter } from "@better-auth/drizzle-adapter";
import { betterAuth } from "better-auth";
import { nextCookies } from "better-auth/next-js";
import { admin, magicLink, twoFactor } from "better-auth/plugins";
import { eq } from "drizzle-orm";

import { db } from "@/db";
import * as schema from "@/db/schema";
import { BRAND } from "@/lib/brand";
import { sendEmail } from "@/lib/email/send";
import { magicLinkEmail, resetPasswordEmail, toLocale } from "@/lib/email/templates";
import { env, publicEnv } from "@/lib/env";

import { ac, accessRoles } from "./access-control";
import { localeFromRequest } from "./locale";
import { DEFAULT_ROLE, isStaff, parseRole } from "./roles";

async function roleOfEmail(email: string) {
  const [row] = await db
    .select({ role: schema.user.role })
    .from(schema.user)
    .where(eq(schema.user.email, email.toLowerCase()))
    .limit(1);
  return row ? parseRole(row.role) : null;
}

async function roleOfUserId(id: string) {
  const [row] = await db
    .select({ role: schema.user.role })
    .from(schema.user)
    .where(eq(schema.user.id, id))
    .limit(1);
  return row ? parseRole(row.role) : null;
}

export const auth = betterAuth({
  appName: BRAND.en,
  baseURL: env.BETTER_AUTH_URL,
  secret: env.BETTER_AUTH_SECRET,
  trustedOrigins: [publicEnv.NEXT_PUBLIC_SITE_URL],

  database: drizzleAdapter(db, { provider: "mysql", schema }),

  emailAndPassword: {
    enabled: true,
    minPasswordLength: 10,
    sendResetPassword: async ({ user, url }, request) => {
      await sendEmail(await resetPasswordEmail(user.email, url, localeFromRequest(request)));
    },
  },

  session: {
    expiresIn: 60 * 60 * 24 * 30, // customers: 30 days, refreshed daily
    updateAge: 60 * 60 * 24,
    // Staff sessions are additionally capped at 12h in lib/auth/guards.ts.
  },

  rateLimit: {
    enabled: env.NODE_ENV === "production",
    storage: "database", // PM2 cluster mode: memory is not shared between processes
    window: 60,
    max: 100,
    customRules: {
      "/sign-in/email": { window: 60, max: 5 },
      "/sign-up/email": { window: 60, max: 5 },
      "/sign-in/magic-link": { window: 60, max: 3 },
      "/two-factor/*": { window: 60, max: 5 },
      "/request-password-reset": { window: 60, max: 3 },
    },
  },

  databaseHooks: {
    session: {
      create: {
        // Defence in depth: magic links bypass 2FA, so they must never sign in staff.
        before: async (session, ctx) => {
          if (ctx?.path?.startsWith("/magic-link")) {
            const role = await roleOfUserId(session.userId);
            if (role && isStaff(role)) return false;
          }
        },
      },
    },
  },

  plugins: [
    admin({
      ac,
      roles: accessRoles,
      defaultRole: DEFAULT_ROLE,
      adminRoles: ["owner", "admin"],
    }),
    twoFactor({
      issuer: BRAND.en,
      backupCodeOptions: { amount: 10 },
    }),
    magicLink({
      expiresIn: 60 * 10,
      sendMagicLink: async ({ email, url, metadata }, ctx) => {
        // Staff must sign in with password + 2FA. Respond identically, but send nothing.
        const role = await roleOfEmail(email);
        if (role && isStaff(role)) return;
        const locale = metadata?.locale
          ? toLocale(metadata.locale)
          : localeFromRequest(ctx?.request);
        await sendEmail(await magicLinkEmail(email, url, locale));
      },
    }),
    nextCookies(), // must stay last
  ],
});

export type AuthSession = typeof auth.$Infer.Session;
