import { z } from "zod";

/**
 * Environment validation. Imported by next.config.ts, so the app refuses to
 * start or build with a missing or malformed variable.
 *
 * Add each phase's variables here AND to .env.example.
 * Public (browser-exposed) variables must start with NEXT_PUBLIC_ and be read
 * through `publicEnv` so Next can inline them.
 */

const publicSchema = z.object({
  NEXT_PUBLIC_SITE_URL: z.url(),
});

const serverSchema = publicSchema.extend({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
});

function formatIssues(error: z.ZodError): string {
  return error.issues.map((i) => `  - ${i.path.join(".")}: ${i.message}`).join("\n");
}

const publicResult = publicSchema.safeParse({
  // Each NEXT_PUBLIC_ variable must be referenced literally to be inlined in the client bundle.
  NEXT_PUBLIC_SITE_URL: process.env.NEXT_PUBLIC_SITE_URL,
});

if (!publicResult.success) {
  throw new Error(`Invalid public environment variables:\n${formatIssues(publicResult.error)}`);
}

export const publicEnv = publicResult.data;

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
