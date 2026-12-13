import "server-only";

import { createHash, randomBytes } from "node:crypto";

import { hashPassword } from "better-auth/crypto";
import { and, eq, gt, isNull, ne } from "drizzle-orm";
import { after } from "next/server";
import type { z } from "zod";

import { db } from "@/db";
import { account, session, staffInvites, user } from "@/db/schema";
import { affectedRows, type Executor } from "@/db/tx";
import { isStaff, parseRole } from "@/lib/auth/roles";
import { deliverOutbox, enqueueEmail } from "@/lib/email/outbox";
import { staffInviteEmail } from "@/lib/email/templates";
import { env } from "@/lib/env";
import type {
  acceptInviteSchema,
  inviteSchema,
  roleChangeSchema,
  suspendSchema,
} from "@/lib/validation/admin/team";

import { type AdminContext, AdminError } from "./action";
import { audit } from "./audit";

/**
 * Team management (§8 Team, owner only). Invitations are one-time links valid 48h whose token
 * is stored hashed; accepting is a compare-and-set on the invite row in the same transaction
 * that creates the account, so a link can never be used twice. The last active owner can
 * never be demoted or suspended, and nobody can change or suspend themselves.
 */

export const INVITE_TTL_MS = 48 * 60 * 60 * 1000;

export function hashToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

const ROLE_NAMES = { owner: "مالك", admin: "مشرف", editor: "محرّر" } as const;

export async function inviteStaff(input: z.output<typeof inviteSchema>, ctx: AdminContext) {
  const token = randomBytes(32).toString("base64url");
  const now = new Date();
  const expiresAt = new Date(now.getTime() + INVITE_TTL_MS);
  const outboxId = await db.transaction(async (tx) => {
    const [existing] = await tx
      .select({ role: user.role })
      .from(user)
      .where(eq(user.email, input.email));
    if (existing && isStaff(parseRole(existing.role))) {
      throw new AdminError("invalid", { email: ["alreadyStaff"] });
    }
    // A new invite replaces any pending one for the same email.
    await tx
      .update(staffInvites)
      .set({ revokedAt: now })
      .where(
        and(
          eq(staffInvites.email, input.email),
          isNull(staffInvites.acceptedAt),
          isNull(staffInvites.revokedAt),
        ),
      );
    const id = crypto.randomUUID();
    await tx.insert(staffInvites).values({
      id,
      email: input.email,
      role: input.role,
      tokenHash: hashToken(token),
      invitedBy: ctx.userId,
      expiresAt,
      createdAt: now,
    });
    const [inviter] = await tx
      .select({ name: user.name })
      .from(user)
      .where(eq(user.id, ctx.userId));
    await audit(tx, ctx, {
      action: "team.invite",
      entity: "staff_invite",
      entityId: id,
      diff: { email: [null, input.email], role: [null, input.role] },
    });
    return enqueueEmail(tx, {
      kind: "staff_invite",
      dedupeKey: `staff_invite:${id}`,
      message: await staffInviteEmail(input.email, {
        url: `${env.NEXT_PUBLIC_SITE_URL}/admin/invite/${token}`,
        role: ROLE_NAMES[input.role],
        inviter: inviter?.name ?? "—",
        expiresAt,
      }),
    });
  });
  after(() => deliverOutbox({ ids: [outboxId] }));
}

export async function revokeInvite(id: string, ctx: AdminContext) {
  await db.transaction(async (tx) => {
    const changed = affectedRows(
      await tx
        .update(staffInvites)
        .set({ revokedAt: new Date() })
        .where(
          and(
            eq(staffInvites.id, id),
            isNull(staffInvites.acceptedAt),
            isNull(staffInvites.revokedAt),
          ),
        ),
    );
    if (changed === 0) throw new AdminError("alreadyDone");
    await audit(tx, ctx, { action: "team.revoke_invite", entity: "staff_invite", entityId: id });
  });
}

/** A pending, unexpired invite for this token, or null (for the invite page). */
export async function findInvite(token: string, now = new Date()) {
  const [row] = await db
    .select({
      id: staffInvites.id,
      email: staffInvites.email,
      role: staffInvites.role,
      expiresAt: staffInvites.expiresAt,
    })
    .from(staffInvites)
    .where(
      and(
        eq(staffInvites.tokenHash, hashToken(token)),
        isNull(staffInvites.acceptedAt),
        isNull(staffInvites.revokedAt),
        gt(staffInvites.expiresAt, now),
      ),
    );
  return row ?? null;
}

export class InviteError extends Error {}

/**
 * Accepts an invitation: consumes the token (once), then creates the staff account, or turns
 * an existing customer account into staff with the new password. Existing sessions of that
 * account are revoked. The person then signs in and must enrol in 2FA.
 */
export async function acceptInvite(input: z.output<typeof acceptInviteSchema>, now = new Date()) {
  // Better Auth's default hasher (scrypt), the one sign-in verifies against: no custom
  // password.hash is configured in lib/auth/auth.ts.
  const passwordHash = await hashPassword(input.password);
  return db.transaction(async (tx) => {
    const [invite] = await tx
      .select()
      .from(staffInvites)
      .where(eq(staffInvites.tokenHash, hashToken(input.token)))
      .for("update");
    const consumed =
      invite &&
      affectedRows(
        await tx
          .update(staffInvites)
          .set({ acceptedAt: now })
          .where(
            and(
              eq(staffInvites.id, invite.id),
              isNull(staffInvites.acceptedAt),
              isNull(staffInvites.revokedAt),
              gt(staffInvites.expiresAt, now),
            ),
          ),
      ) === 1;
    if (!invite || !consumed) throw new InviteError("invalid");

    const [existing] = await tx.select().from(user).where(eq(user.email, invite.email));
    let userId: string;
    if (existing) {
      if (isStaff(parseRole(existing.role))) throw new InviteError("invalid");
      userId = existing.id;
      await tx
        .update(user)
        .set({ role: invite.role, name: input.name, emailVerified: true, banned: false })
        .where(eq(user.id, userId));
      await tx.delete(session).where(eq(session.userId, userId));
      const [credential] = await tx
        .select({ id: account.id })
        .from(account)
        .where(and(eq(account.userId, userId), eq(account.providerId, "credential")));
      if (credential) {
        await tx
          .update(account)
          .set({ password: passwordHash })
          .where(eq(account.id, credential.id));
      } else {
        await tx.insert(account).values({
          id: crypto.randomUUID(),
          accountId: userId,
          providerId: "credential",
          userId,
          password: passwordHash,
          updatedAt: now,
        });
      }
    } else {
      userId = crypto.randomUUID();
      await tx.insert(user).values({
        id: userId,
        name: input.name,
        email: invite.email,
        emailVerified: true,
        role: invite.role,
        createdAt: now,
        updatedAt: now,
      });
      await tx.insert(account).values({
        id: crypto.randomUUID(),
        accountId: userId,
        providerId: "credential",
        userId,
        password: passwordHash,
        updatedAt: now,
      });
    }
    await audit(
      tx,
      { userId, role: parseRole(invite.role), ip: null },
      {
        action: "team.accept_invite",
        entity: "user",
        entityId: userId,
        diff: { role: [existing?.role ?? null, invite.role] },
      },
    );
    return { email: invite.email };
  });
}

/** Owners other than `exceptId` who can still sign in. Locks the owner rows (no race). */
async function otherActiveOwners(tx: Executor, exceptId: string) {
  const owners = await tx
    .select({ banned: user.banned })
    .from(user)
    .where(and(eq(user.role, "owner"), ne(user.id, exceptId)))
    .for("update");
  return owners.filter((o) => !o.banned).length;
}

async function lockStaffTarget(tx: Executor, userId: string, ctx: AdminContext) {
  if (userId === ctx.userId) throw new AdminError("selfChange");
  const [target] = await tx.select().from(user).where(eq(user.id, userId)).for("update");
  if (!target || !isStaff(parseRole(target.role))) throw new AdminError("notFound");
  return target;
}

export async function changeRole(input: z.output<typeof roleChangeSchema>, ctx: AdminContext) {
  await db.transaction(async (tx) => {
    const target = await lockStaffTarget(tx, input.userId, ctx);
    if (target.role === input.role) throw new AdminError("alreadyDone");
    if (target.role === "owner" && (await otherActiveOwners(tx, target.id)) === 0) {
      throw new AdminError("lastOwner");
    }
    await tx.update(user).set({ role: input.role }).where(eq(user.id, target.id));
    // New permissions apply from the next sign-in.
    await tx.delete(session).where(eq(session.userId, target.id));
    await audit(tx, ctx, {
      action: "team.role",
      entity: "user",
      entityId: target.id,
      diff: { role: [target.role, input.role] },
    });
  });
}

/** Suspends (signs out everywhere and blocks sign-in) or reinstates a staff member. */
export async function setSuspended(input: z.output<typeof suspendSchema>, ctx: AdminContext) {
  await db.transaction(async (tx) => {
    const target = await lockStaffTarget(tx, input.userId, ctx);
    if (Boolean(target.banned) === input.suspended) throw new AdminError("alreadyDone");
    if (
      input.suspended &&
      target.role === "owner" &&
      (await otherActiveOwners(tx, target.id)) === 0
    ) {
      throw new AdminError("lastOwner");
    }
    await tx
      .update(user)
      .set({ banned: input.suspended, banReason: input.suspended ? "suspended by owner" : null })
      .where(eq(user.id, target.id));
    if (input.suspended) await tx.delete(session).where(eq(session.userId, target.id));
    await audit(tx, ctx, {
      action: input.suspended ? "team.suspend" : "team.reinstate",
      entity: "user",
      entityId: target.id,
    });
  });
}
