import { describe, expect, it } from "vitest";

import { evaluateStaffAccess, type SessionLike } from "@/lib/auth/access";

const NOW = new Date("2026-12-10T12:00:00Z");
const hoursAgo = (h: number) => new Date(NOW.getTime() - h * 3_600_000);

function session(role: string, opts: { twoFactor?: boolean; createdAt?: Date } = {}): SessionLike {
  return {
    user: { id: "u1", role, twoFactorEnabled: opts.twoFactor ?? true },
    session: { createdAt: opts.createdAt ?? hoursAgo(1) },
  };
}

describe("evaluateStaffAccess", () => {
  it("rejects signed-out visitors", () => {
    expect(evaluateStaffAccess(null, { now: NOW })).toEqual({
      ok: false,
      reason: "unauthenticated",
    });
  });

  it("rejects customers even with a valid session", () => {
    expect(evaluateStaffAccess(session("customer"), { now: NOW })).toMatchObject({
      reason: "not-staff",
    });
  });

  it("forces staff without 2FA to the setup screen", () => {
    for (const role of ["owner", "admin", "editor"]) {
      expect(evaluateStaffAccess(session(role, { twoFactor: false }), { now: NOW })).toMatchObject({
        reason: "needs-2fa",
      });
    }
  });

  it("lets staff without 2FA reach only the setup screen", () => {
    const result = evaluateStaffAccess(session("admin", { twoFactor: false }), {
      now: NOW,
      allowWithout2fa: true,
    });
    expect(result).toEqual({ ok: true, role: "admin" });
  });

  it("expires staff sessions after 12 hours", () => {
    expect(
      evaluateStaffAccess(session("owner", { createdAt: hoursAgo(11.9) }), { now: NOW }).ok,
    ).toBe(true);
    expect(
      evaluateStaffAccess(session("owner", { createdAt: hoursAgo(12.1) }), { now: NOW }),
    ).toMatchObject({
      reason: "expired",
    });
  });

  it("checks the permission last", () => {
    expect(
      evaluateStaffAccess(session("editor"), { now: NOW, permission: "orders:manage" }),
    ).toMatchObject({ reason: "forbidden" });
    expect(
      evaluateStaffAccess(session("editor"), { now: NOW, permission: "products:manage" }),
    ).toEqual({ ok: true, role: "editor" });
    expect(
      evaluateStaffAccess(session("admin"), { now: NOW, permission: "team:manage" }),
    ).toMatchObject({ reason: "forbidden" });
    expect(evaluateStaffAccess(session("owner"), { now: NOW, permission: "team:manage" })).toEqual({
      ok: true,
      role: "owner",
    });
  });
});
