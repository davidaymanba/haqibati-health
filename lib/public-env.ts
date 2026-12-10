/**
 * Browser-safe public variables, with no Zod in the client bundle.
 * They are validated at boot by lib/env.ts (imported by next.config.ts), so a missing or
 * malformed value fails the build/start before this module is ever served.
 * Each NEXT_PUBLIC_ variable must be referenced literally so Next can inline it.
 */
export const publicEnv = {
  NEXT_PUBLIC_SITE_URL: process.env.NEXT_PUBLIC_SITE_URL as string,
  NEXT_PUBLIC_MOTION_DEBUG: process.env.NEXT_PUBLIC_MOTION_DEBUG as "0" | "1" | undefined,
} as const;
