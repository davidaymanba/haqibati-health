import "server-only";

import { and, eq, gte, lt, ne, or } from "drizzle-orm";

import { db } from "@/db";
import { availabilityRules, blockedDates, consultationSlots } from "@/db/schema";
import { affectedRows, type Executor } from "@/db/tx";

import { generateSlotStarts, HOLD_MINUTES, SLOT_MINUTES } from "./slots";

/**
 * Consultation slot holds (§7.5). Slot rows are created lazily (INSERT IGNORE on the unique
 * `startsAt`) when someone holds a time. Every state change is a single compare-and-set UPDATE,
 * so two customers can never hold or book the same slot.
 */

/** Opens held slots whose hold has expired. Called on read and by /api/cron/cleanup. */
export async function releaseExpiredHolds(now = new Date(), ex: Executor = db): Promise<number> {
  return affectedRows(
    await ex
      .update(consultationSlots)
      .set({ status: "open", holdToken: null, holdExpiresAt: null })
      .where(and(eq(consultationSlots.status, "held"), lt(consultationSlots.holdExpiresAt, now))),
  );
}

/** The schedule's slot starts from `now`. Admin passes `minNoticeHours: 0` (e.g. reschedule). */
export async function schedule(
  now: Date,
  options: { minNoticeHours?: number; days?: number; ex?: Executor } = {},
) {
  const ex = options.ex ?? db;
  const [rules, blocked] = await Promise.all([
    ex.select().from(availabilityRules),
    ex.select({ day: blockedDates.day }).from(blockedDates),
  ]);
  return generateSlotStarts({
    rules,
    blockedDays: new Set(blocked.map((b) => b.day)),
    now,
    minNoticeHours: options.minNoticeHours,
    days: options.days,
  });
}

/** Bookable slot starts: the schedule minus slots that are held (unexpired), booked or blocked. */
export async function availableSlots(now = new Date()): Promise<Date[]> {
  const starts = await schedule(now);
  if (starts.length === 0) return [];
  const taken = await db
    .select({ startsAt: consultationSlots.startsAt })
    .from(consultationSlots)
    .where(
      and(
        gte(consultationSlots.startsAt, starts[0]!),
        ne(consultationSlots.status, "open"),
        or(ne(consultationSlots.status, "held"), gte(consultationSlots.holdExpiresAt, now)),
      ),
    );
  const takenSet = new Set(taken.map((t) => t.startsAt.getTime()));
  return starts.filter((s) => !takenSet.has(s.getTime()));
}

export type HoldResult =
  | { ok: true; slotId: string; startsAt: Date; expiresAt: Date }
  | { ok: false; error: "unavailable" };

/**
 * Holds the slot starting at `startsAt` for HOLD_MINUTES under `token` (the booking id).
 * The start must be in the current schedule (recomputed here: never trust the client).
 */
export async function holdSlot(
  startsAt: Date,
  token: string,
  now = new Date(),
): Promise<HoldResult> {
  const valid = (await schedule(now)).some((s) => s.getTime() === startsAt.getTime());
  if (!valid) return { ok: false, error: "unavailable" };

  await db
    .insert(consultationSlots)
    .ignore()
    .values({ startsAt, endsAt: new Date(startsAt.getTime() + SLOT_MINUTES * 60_000) });

  const expiresAt = new Date(now.getTime() + HOLD_MINUTES * 60_000);
  const held = affectedRows(
    await db
      .update(consultationSlots)
      .set({ status: "held", holdToken: token, holdExpiresAt: expiresAt })
      .where(
        and(
          eq(consultationSlots.startsAt, startsAt),
          or(
            eq(consultationSlots.status, "open"),
            and(eq(consultationSlots.status, "held"), lt(consultationSlots.holdExpiresAt, now)),
          ),
        ),
      ),
  );
  if (held === 0) return { ok: false, error: "unavailable" };
  const [slot] = await db
    .select({ id: consultationSlots.id })
    .from(consultationSlots)
    .where(eq(consultationSlots.startsAt, startsAt))
    .limit(1);
  return { ok: true, slotId: slot!.id, startsAt, expiresAt };
}

/**
 * Books a slot when its payment arrives. Succeeds if the slot is still ours, open, or held by
 * someone whose hold expired. Returns false when another customer has it (order is flagged).
 */
export async function confirmSlot(ex: Executor, slotId: string, token: string, now = new Date()) {
  const booked = affectedRows(
    await ex
      .update(consultationSlots)
      .set({ status: "booked", holdToken: null, holdExpiresAt: null })
      .where(
        and(
          eq(consultationSlots.id, slotId),
          or(
            eq(consultationSlots.status, "open"),
            and(
              eq(consultationSlots.status, "held"),
              or(eq(consultationSlots.holdToken, token), lt(consultationSlots.holdExpiresAt, now)),
            ),
          ),
        ),
      ),
  );
  return booked === 1;
}

/** Lets go of a hold early (customer left checkout or the order failed). Only our own hold. */
export async function releaseHold(slotId: string, token: string): Promise<void> {
  await db
    .update(consultationSlots)
    .set({ status: "open", holdToken: null, holdExpiresAt: null })
    .where(
      and(
        eq(consultationSlots.id, slotId),
        eq(consultationSlots.status, "held"),
        eq(consultationSlots.holdToken, token),
      ),
    );
}

/**
 * Admin: books the slot at `startsAt` directly (reschedule). Same compare-and-set as a hold:
 * succeeds only if the slot is open or its hold expired. Returns the slot id, or null if taken.
 */
export async function bookSlotAt(ex: Executor, startsAt: Date, now = new Date()) {
  await ex
    .insert(consultationSlots)
    .ignore()
    .values({ startsAt, endsAt: new Date(startsAt.getTime() + SLOT_MINUTES * 60_000) });
  const booked = affectedRows(
    await ex
      .update(consultationSlots)
      .set({ status: "booked", holdToken: null, holdExpiresAt: null })
      .where(
        and(
          eq(consultationSlots.startsAt, startsAt),
          or(
            eq(consultationSlots.status, "open"),
            and(eq(consultationSlots.status, "held"), lt(consultationSlots.holdExpiresAt, now)),
          ),
        ),
      ),
  );
  if (booked === 0) return null;
  const [slot] = await ex
    .select({ id: consultationSlots.id })
    .from(consultationSlots)
    .where(eq(consultationSlots.startsAt, startsAt))
    .limit(1);
  return slot!.id;
}

/** Admin: closes one time (open or expired hold → blocked). False if it is taken. */
export async function blockSlotAt(ex: Executor, startsAt: Date, now = new Date()) {
  await ex
    .insert(consultationSlots)
    .ignore()
    .values({ startsAt, endsAt: new Date(startsAt.getTime() + SLOT_MINUTES * 60_000) });
  return (
    affectedRows(
      await ex
        .update(consultationSlots)
        .set({ status: "blocked", holdToken: null, holdExpiresAt: null })
        .where(
          and(
            eq(consultationSlots.startsAt, startsAt),
            or(
              eq(consultationSlots.status, "open"),
              and(eq(consultationSlots.status, "held"), lt(consultationSlots.holdExpiresAt, now)),
            ),
          ),
        ),
    ) === 1
  );
}

/** Admin: reopens a blocked time. */
export async function unblockSlotAt(ex: Executor, startsAt: Date) {
  return (
    affectedRows(
      await ex
        .update(consultationSlots)
        .set({ status: "open" })
        .where(
          and(eq(consultationSlots.startsAt, startsAt), eq(consultationSlots.status, "blocked")),
        ),
    ) === 1
  );
}

/** Frees a booked slot (the booking moved or was cancelled). */
export async function freeBookedSlot(ex: Executor, slotId: string) {
  await ex
    .update(consultationSlots)
    .set({ status: "open" })
    .where(and(eq(consultationSlots.id, slotId), eq(consultationSlots.status, "booked")));
}
