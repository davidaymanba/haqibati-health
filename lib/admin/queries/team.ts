import "server-only";

import { and, count, desc, eq, gte, inArray, isNull, like, lt, type SQL } from "drizzle-orm";
import { alias } from "drizzle-orm/mysql-core";
import { z } from "zod";

import { db } from "@/db";
import { auditLog, session, staffInvites, user } from "@/db/schema";
import { STAFF_ROLES } from "@/lib/auth/roles";
import { addDays, riyadhToUtc } from "@/lib/booking/time";

import { PAGE_SIZE, parseList } from "../pagination";

export async function listTeam() {
  const [members, invites] = await Promise.all([
    db
      .select({
        id: user.id,
        name: user.name,
        email: user.email,
        role: user.role,
        banned: user.banned,
        twoFactorEnabled: user.twoFactorEnabled,
        createdAt: user.createdAt,
      })
      .from(user)
      .where(inArray(user.role, [...STAFF_ROLES]))
      .orderBy(user.role, user.name),
    db
      .select({
        id: staffInvites.id,
        email: staffInvites.email,
        role: staffInvites.role,
        expiresAt: staffInvites.expiresAt,
        createdAt: staffInvites.createdAt,
        inviter: user.name,
      })
      .from(staffInvites)
      .leftJoin(user, eq(user.id, staffInvites.invitedBy))
      .where(and(isNull(staffInvites.acceptedAt), isNull(staffInvites.revokedAt)))
      .orderBy(desc(staffInvites.createdAt)),
  ]);
  const lastSeen = members.length
    ? await db
        .select({ userId: session.userId, at: session.updatedAt })
        .from(session)
        .where(
          inArray(
            session.userId,
            members.map((m) => m.id),
          ),
        )
        .orderBy(desc(session.updatedAt))
    : [];
  const seen = new Map<string, Date>();
  for (const s of lastSeen) if (!seen.has(s.userId)) seen.set(s.userId, s.at);
  const now = Date.now();
  return {
    members: members.map((m) => ({ ...m, lastSeen: seen.get(m.id) ?? null })),
    invites: invites.map((i) => ({ ...i, expired: i.expiresAt.getTime() < now })),
  };
}

const day = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/)
  .optional()
  .catch(undefined);

export const auditFilters = z.object({
  actor: z.string().max(64).optional().catch(undefined),
  entity: z
    .string()
    .max(64)
    .regex(/^[a-z_]+$/)
    .optional()
    .catch(undefined),
  from: day,
  to: day,
});

export async function listAudit(raw: Record<string, string | string[] | undefined>) {
  const params = parseList(raw, auditFilters);
  const where: SQL[] = [];
  if (params.actor) where.push(eq(auditLog.actorId, params.actor));
  if (params.entity) where.push(eq(auditLog.entity, params.entity));
  if (params.q) where.push(like(auditLog.entityId, `%${params.q.replace(/[\\%_]/g, "\\$&")}%`));
  if (params.from) where.push(gte(auditLog.createdAt, riyadhToUtc(params.from, 0)));
  if (params.to) where.push(lt(auditLog.createdAt, riyadhToUtc(addDays(params.to, 1), 0)));
  const filter = where.length ? and(...where) : undefined;
  const actor = alias(user, "actor");
  const [rows, [total], actors, entities] = await Promise.all([
    db
      .select({
        id: auditLog.id,
        action: auditLog.action,
        entity: auditLog.entity,
        entityId: auditLog.entityId,
        diff: auditLog.diff,
        reason: auditLog.reason,
        ip: auditLog.ip,
        createdAt: auditLog.createdAt,
        actorName: actor.name,
        actorEmail: actor.email,
      })
      .from(auditLog)
      .leftJoin(actor, eq(actor.id, auditLog.actorId))
      .where(filter)
      .orderBy(desc(auditLog.createdAt))
      .limit(PAGE_SIZE)
      .offset(params.offset),
    db.select({ n: count() }).from(auditLog).where(filter),
    db
      .selectDistinct({ id: user.id, name: user.name })
      .from(auditLog)
      .innerJoin(user, eq(user.id, auditLog.actorId)),
    db.selectDistinct({ entity: auditLog.entity }).from(auditLog),
  ]);
  return { rows, total: total?.n ?? 0, params, actors, entities: entities.map((e) => e.entity) };
}
