import { z } from "zod";

/**
 * Environment validation. Imported by next.config.ts, so the app refuses to
 * start or build with a missing or malformed variable.
 *
 * Add each phase's variables here AND to .env.example.
 * Public (browser-exposed) variables must start with NEXT_PUBLIC_, be validated here, and be
 * listed in lib/public-env.ts, which client components import (it carries no Zod).
 */

const publicSchema = z.object({
  NEXT_PUBLIC_SITE_URL: z.url(),
  // "1" exposes window.__motionDebug in a production build (Playwright only).
  NEXT_PUBLIC_MOTION_DEBUG: z.enum(["0", "1"]).optional(),
});

const serverSchema = publicSchema.extend({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),

  // Database (Phase 1)
  DATABASE_URL: z.url().startsWith("mysql://"),

  // Better Auth (Phase 1)
  BETTER_AUTH_SECRET: z.string().min(32, "Generate with: openssl rand -base64 32"),
  BETTER_AUTH_URL: z.url(),

  // Email (Phase 1: SMTP to Mailpit in dev. Phase 4 adds Resend.)
  SMTP_URL: z.url().optional(),
  EMAIL_FROM: z.string().min(3),

  // Contact form (Phase 3): where messages are emailed. Unset: they are only stored (leads).
  CONTACT_TO: z.email().optional(),
  // "1" shows draft quiz questions (flagged "awaiting review") in a production build, e.g. on
  // staging. Read at build time like ENABLE_LAB. Never set it on the live site.
  SHOW_QUIZ_DRAFTS: z.enum(["0", "1"]).optional(),

  // Motion lab (/[locale]/lab): always on in dev, opt-in in production (Phase 2).
  // Read at BUILD time: the page is prerendered, so set it for `next build`, not only `next start`.
  ENABLE_LAB: z.enum(["0", "1"]).optional(),

  // "1" lets search engines crawl (robots.txt). Anything else disallows everything, so a
  // staging server is never indexed. Set it on the live site only. Read at build time.
  ALLOW_INDEXING: z.enum(["0", "1"]).optional(),
});

function formatIssues(error: z.ZodError): string {
  return error.issues.map((i) => `  - ${i.path.join(".")}: ${i.message}`).join("\n");
}

const publicResult = publicSchema.safeParse({
  NEXT_PUBLIC_SITE_URL: process.env.NEXT_PUBLIC_SITE_URL,
  NEXT_PUBLIC_MOTION_DEBUG: process.env.NEXT_PUBLIC_MOTION_DEBUG,
});

if (!publicResult.success) {
  throw new Error(`Invalid public environment variables:\n${formatIssues(publicResult.error)}`);
}

/** Client code imports `publicEnv` from `@/lib/public-env` (no Zod in the browser). */
export { publicEnv } from "./public-env";

function parseServerEnv() {
  const result = serverSchema.safeParse(process.env);
  if (!result.success) {
    throw new Error(`Invalid server environment variables:\n${formatIssues(result.error)}`);
  }
  return result.data;
}

/** Server-only variables. Throws if accessed in the browser. */
export const env: z.infer<typeof serverSchema> =
  typeof window === "undefined"
    ? parseServerEnv()
    : new Proxy({} as z.infer<typeof serverSchema>, {
        get() {
          throw new Error("Server environment variables cannot be read in the browser.");
        },
      });
