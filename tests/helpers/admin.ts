import { inArray } from "drizzle-orm";
import { vi } from "vitest";

import { db } from "@/db";
import { user } from "@/db/schema";
import type { Role } from "@/lib/auth/roles";

/**
 * Admin action tests run the real actions (adminAction → assertStaff → handler → DB) with the
 * session swapped in. Each test file must declare, before its imports run:
 *
 *   vi.mock("next/headers", () => adminMocks.headers);
 *   vi.mock("next/cache", () => adminMocks.cache);
 *   vi.mock("@/lib/auth/auth", () => adminMocks.auth);
 *
 * Actions that call after() also need next/server mocked: see `serverMock`.
 */
export type FakeSession = {
  user: { id: string; email: string; name: string; role: string; twoFactorEnabled: boolean };
  session: { createdAt: Date };
} | null;

export const state: { session: FakeSession } = { session: null };

const created: string[] = [];

/** Creates a real user row (audit_log references it) and signs "in" as them. */
export async function signInAs(
  role: Role,
  options: { twoFactor?: boolean; sessionAgeMs?: number } = {},
) {
  const id = crypto.randomUUID();
  const email = `admin-test-${role}-${id.slice(0, 8)}@example.test`;
  await db.insert(user).values({
    id,
    name: `Test ${role}`,
    email,
    role,
    emailVerified: true,
    twoFactorEnabled: options.twoFactor ?? true,
  });
  created.push(id);
  state.session = {
    user: { id, email, name: `Test ${role}`, role, twoFactorEnabled: options.twoFactor ?? true },
    session: { createdAt: new Date(Date.now() - (options.sessionAgeMs ?? 0)) },
  };
  return { id, email };
}

export function signOut() {
  state.session = null;
}

export async function cleanupAdminUsers() {
  if (created.length) await db.delete(user).where(inArray(user.id, created.splice(0)));
}

export const revalidated: string[] = [];
export const magicLinks: unknown[] = [];

export function mockModules() {
  return {
    headers: {
      headers: async () => new Headers({ "x-forwarded-for": "203.0.113.7" }),
      cookies: async () => ({ get: () => undefined, getAll: () => [], has: () => false }),
      draftMode: async () => ({ isEnabled: false, enable: vi.fn(), disable: vi.fn() }),
    },
    cache: {
      updateTag: (tag: string) => revalidated.push(tag),
      revalidateTag: (tag: string) => revalidated.push(tag),
      revalidatePath: vi.fn(),
      cacheLife: vi.fn(),
      cacheTag: vi.fn(),
      refresh: vi.fn(),
    },
    auth: {
      auth: {
        api: {
          getSession: async () => state.session,
          signOut: vi.fn(),
          signInMagicLink: async (input: unknown) => {
            magicLinks.push(input);
            return { status: true };
          },
        },
      },
    },
  };
}

/** next/server with after() run immediately-and-forgotten (no request scope in tests). */
export async function serverMock(importOriginal: () => Promise<Record<string, unknown>>) {
  return { ...(await importOriginal()), after: vi.fn(), connection: async () => {} };
}
