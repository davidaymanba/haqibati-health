import { verifyPassword } from "better-auth/crypto";
import { and, eq, inArray, like, ne } from "drizzle-orm";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("next/headers", async () => (await import("../helpers/admin")).mockModules().headers);
vi.mock("next/cache", async () => (await import("../helpers/admin")).mockModules().cache);
vi.mock("next/server", async (importOriginal) =>
  (await import("../helpers/admin")).serverMock(importOriginal),
);
vi.mock("@/lib/auth/auth", async () => (await import("../helpers/admin")).mockModules().auth);

import { db, pool } from "@/db";
import { account, emailOutbox, session, siteSettings, staffInvites, user } from "@/db/schema";
import {
  changeRoleAction,
  inviteStaffAction,
  revokeInviteAction,
  saveSettingsAction,
  setSuspendedAction,
} from "@/lib/actions/admin/team";
import { acceptInviteAction } from "@/lib/actions/invite";
import { hashToken } from "@/lib/admin/team";
import { evaluateStaffAccess } from "@/lib/auth/access";

import { cleanupAdminUsers, revalidated, signInAs, signOut } from "../helpers/admin";

const tag = crypto.randomUUID().slice(0, 8);
const email = (name: string) => `team-${tag}-${name}@example.test`;
const PASSWORD = "a-strong-password-1";

/** The invite link's token, read from the queued email. */
async function tokenFor(address: string) {
  const rows = await db
    .select({ payload: emailOutbox.payload })
    .from(emailOutbox)
    .where(eq(emailOutbox.kind, "staff_invite"));
  const mine = rows.map((r) => JSON.stringify(r.payload)).filter((p) => p.includes(address));
  // Outbox rows have no reliable order within a millisecond: return the token of the live invite.
  const tokens = mine.flatMap((p) =>
    [...p.matchAll(/\/admin\/invite\/([A-Za-z0-9_-]{43})/g)].map((m) => m[1]!),
  );
  for (const token of tokens) {
    const [row] = await db
      .select({ revokedAt: staffInvites.revokedAt, acceptedAt: staffInvites.acceptedAt })
      .from(staffInvites)
      .where(eq(staffInvites.tokenHash, hashToken(token)));
    if (row && !row.revokedAt && !row.acceptedAt) return token;
  }
  throw new Error(`no live invite email for ${address}`);
}

let savedSettings: (typeof siteSettings.$inferSelect)[] = [];

beforeAll(async () => {
  savedSettings = await db.select().from(siteSettings);
});

beforeEach(() => {
  signOut();
  revalidated.length = 0;
});

afterAll(async () => {
  await db.delete(staffInvites).where(like(staffInvites.email, `team-${tag}-%`));
  await db.delete(user).where(like(user.email, `team-${tag}-%`));
  await db.delete(siteSettings);
  if (savedSettings.length) await db.insert(siteSettings).values(savedSettings);
  await cleanupAdminUsers();
  await pool.end();
});

describe("team permissions", () => {
  it("only the owner manages the team", async () => {
    await signInAs("admin");
    expect(await inviteStaffAction({ email: email("x"), role: "editor" })).toEqual({
      ok: false,
      error: "forbidden",
    });
  });
});

describe("invitations", () => {
  it("stores only the token hash and emails a one-time link", async () => {
    await signInAs("owner");
    expect(await inviteStaffAction({ email: email("ed").toUpperCase(), role: "editor" })).toEqual({
      ok: true,
      data: undefined,
    });
    const token = await tokenFor(email("ed"));
    const [row] = await db
      .select()
      .from(staffInvites)
      .where(eq(staffInvites.email, email("ed")));
    expect(row?.tokenHash).toBe(hashToken(token));
    expect(row?.tokenHash).not.toContain(token);
    expect(row!.expiresAt.getTime() - row!.createdAt.getTime()).toBe(48 * 3600_000);
  });

  it("creates the staff account once; the link cannot be reused", async () => {
    await signInAs("owner");
    await inviteStaffAction({ email: email("new"), role: "admin" });
    const token = await tokenFor(email("new"));
    signOut();
    expect(
      await acceptInviteAction({
        token,
        name: "عضو",
        password: PASSWORD,
        confirm: "different-1234",
      }),
    ).toMatchObject({ ok: false, fieldErrors: { confirm: ["passwordMismatch"] } });
    expect(
      await acceptInviteAction({ token, name: "عضو جديد", password: PASSWORD, confirm: PASSWORD }),
    ).toEqual({ ok: true });
    const [created] = await db
      .select()
      .from(user)
      .where(eq(user.email, email("new")));
    expect(created).toMatchObject({ role: "admin", name: "عضو جديد", emailVerified: true });
    expect(created?.twoFactorEnabled).toBeFalsy(); // enrolled at first sign-in
    const [credential] = await db
      .select()
      .from(account)
      .where(and(eq(account.userId, created!.id), eq(account.providerId, "credential")));
    expect(await verifyPassword({ hash: credential!.password!, password: PASSWORD })).toBe(true);

    expect(
      await acceptInviteAction({ token, name: "مرة ثانية", password: PASSWORD, confirm: PASSWORD }),
    ).toEqual({ ok: false, error: "invalidInvite" });
  });

  it("refuses expired, revoked and replaced links", async () => {
    await signInAs("owner");
    await inviteStaffAction({ email: email("late"), role: "editor" });
    const old = await tokenFor(email("late"));
    await inviteStaffAction({ email: email("late"), role: "editor" });
    const current = await tokenFor(email("late"));
    expect(current).not.toBe(old);
    const accept = (token: string) =>
      acceptInviteAction({ token, name: "x", password: PASSWORD, confirm: PASSWORD });
    expect(await accept(old)).toEqual({ ok: false, error: "invalidInvite" });

    await db
      .update(staffInvites)
      .set({ expiresAt: new Date(Date.now() - 1000) })
      .where(eq(staffInvites.tokenHash, hashToken(current)));
    expect(await accept(current)).toEqual({ ok: false, error: "invalidInvite" });

    await inviteStaffAction({ email: email("rev"), role: "editor" });
    const revoked = await tokenFor(email("rev"));
    const [invite] = await db
      .select()
      .from(staffInvites)
      .where(eq(staffInvites.tokenHash, hashToken(revoked)));
    expect((await revokeInviteAction({ id: invite!.id })).ok).toBe(true);
    expect(await accept(revoked)).toEqual({ ok: false, error: "invalidInvite" });
    expect(await accept("x".repeat(43))).toEqual({ ok: false, error: "invalidInvite" });
  });

  it("turns an existing customer into staff and signs them out", async () => {
    const id = crypto.randomUUID();
    await db.insert(user).values({ id, name: "عميل", email: email("cust"), role: "customer" });
    await db.insert(session).values({
      id: crypto.randomUUID(),
      token: crypto.randomUUID(),
      userId: id,
      expiresAt: new Date(Date.now() + 3600_000),
      updatedAt: new Date(),
    });
    await signInAs("owner");
    await inviteStaffAction({ email: email("cust"), role: "editor" });
    const token = await tokenFor(email("cust"));
    expect(
      await acceptInviteAction({ token, name: "محرر", password: PASSWORD, confirm: PASSWORD }),
    ).toEqual({ ok: true });
    const [row] = await db.select().from(user).where(eq(user.id, id));
    expect(row?.role).toBe("editor");
    expect(await db.select().from(session).where(eq(session.userId, id))).toHaveLength(0);
  });

  it("does not invite someone who is already staff", async () => {
    const owner = await signInAs("owner");
    expect(await inviteStaffAction({ email: owner.email, role: "editor" })).toMatchObject({
      ok: false,
      fieldErrors: { email: ["alreadyStaff"] },
    });
  });
});

describe("roles and suspension", () => {
  async function staff(name: string, role: "owner" | "admin" | "editor") {
    const id = crypto.randomUUID();
    await db.insert(user).values({ id, name, email: email(name), role, twoFactorEnabled: true });
    await db.insert(session).values({
      id: crypto.randomUUID(),
      token: crypto.randomUUID(),
      userId: id,
      expiresAt: new Date(Date.now() + 3600_000),
      updatedAt: new Date(),
    });
    return id;
  }

  it("nobody changes or suspends themselves", async () => {
    const me = await signInAs("owner");
    expect(await changeRoleAction({ userId: me.id, role: "admin" })).toMatchObject({
      error: "selfChange",
    });
    expect(await setSuspendedAction({ userId: me.id, suspended: true })).toMatchObject({
      error: "selfChange",
    });
  });

  it("changes a role and ends that person's sessions", async () => {
    const target = await staff("ed2", "editor");
    await signInAs("owner");
    expect(await changeRoleAction({ userId: target, role: "admin" })).toEqual({
      ok: true,
      data: undefined,
    });
    const [row] = await db.select().from(user).where(eq(user.id, target));
    expect(row?.role).toBe("admin");
    expect(await db.select().from(session).where(eq(session.userId, target))).toHaveLength(0);
  });

  it("suspension blocks access; the last active owner is protected", async () => {
    const target = await staff("own2", "owner");
    const me = await signInAs("owner");
    expect(await setSuspendedAction({ userId: target, suspended: true })).toEqual({
      ok: true,
      data: undefined,
    });
    const [row] = await db.select().from(user).where(eq(user.id, target));
    expect(row?.banned).toBe(true);
    expect(await db.select().from(session).where(eq(session.userId, target))).toHaveLength(0);
    expect(
      evaluateStaffAccess({
        user: { id: target, role: "owner", twoFactorEnabled: true, banned: true },
        session: { createdAt: new Date() },
      }),
    ).toEqual({ ok: false, reason: "not-staff" });

    // Simulate a race where the acting owner lost the role meanwhile: the suspended owner and
    // the actor are then the only owners, so demoting the remaining active one must fail.
    await setSuspendedAction({ userId: target, suspended: false });
    await db
      .update(user)
      .set({ role: "admin" })
      .where(and(eq(user.role, "owner"), ne(user.id, target)));
    expect(await changeRoleAction({ userId: target, role: "editor" })).toMatchObject({
      error: "lastOwner",
    });
    expect(await setSuspendedAction({ userId: target, suspended: true })).toMatchObject({
      error: "lastOwner",
    });
    await db.update(user).set({ role: "owner" }).where(eq(user.id, me.id));
    await db.delete(user).where(inArray(user.id, [target]));
  });
});

describe("site settings", () => {
  const blank = {
    phone: "",
    whatsapp: "",
    email: "",
    social: { instagram: "", x: "", tiktok: "", snapchat: "", youtube: "", linkedin: "" },
    announcement: { enabled: false, textAr: "", textEn: "", href: "" },
  };

  it("admins edit settings; editors cannot", async () => {
    await signInAs("editor");
    expect(await saveSettingsAction(blank)).toEqual({ ok: false, error: "forbidden" });
  });

  it("normalizes numbers, saves the announcement, and deletes blank keys", async () => {
    await signInAs("admin");
    expect(
      await saveSettingsAction({
        ...blank,
        whatsapp: "٠٥٥٤٨٨٩٢٩٦",
        social: { ...blank.social, instagram: "https://instagram.com/haqibati" },
        announcement: { enabled: true, textAr: "خصم الشتاء", textEn: "", href: "/shop" },
      }),
    ).toEqual({ ok: true, data: undefined });
    const rows = Object.fromEntries(
      (await db.select().from(siteSettings)).map((r) => [r.key, r.value]),
    );
    expect(rows["contact.whatsapp"]).toBe("+966554889296");
    expect(rows.social).toEqual({ instagram: "https://instagram.com/haqibati" });
    expect(rows.announcement).toEqual({ textAr: "خصم الشتاء", textEn: null, href: "/shop" });
    expect(rows["contact.phone"]).toBeUndefined();
    expect(revalidated).toContain("settings");

    expect(
      await saveSettingsAction({
        ...blank,
        phone: "12345",
        announcement: { enabled: true, textAr: "", textEn: "", href: "//evil.test" },
      }),
    ).toMatchObject({
      ok: false,
      fieldErrors: {
        phone: ["phone"],
        "announcement.textAr": ["required"],
        "announcement.href": ["target"],
      },
    });
  });
});
