import "server-only";

import { and, eq, ne } from "drizzle-orm";
import { after } from "next/server";
import type { z } from "zod";

import { db } from "@/db";
import { availabilityRules, blockedDates, bookings, consultationSlots, orders } from "@/db/schema";
import { isDuplicateKey, type Executor } from "@/db/tx";
import type { Locale } from "@/i18n/routing";
import {
  blockSlotAt,
  bookSlotAt,
  freeBookedSlot,
  schedule,
  unblockSlotAt,
} from "@/lib/booking/hold";
import { consultationIcs } from "@/lib/commerce/orders";
import { deliverOutbox, enqueueEmail } from "@/lib/email/outbox";
import { bookingUpdatedEmail } from "@/lib/email/templates";
import {
  type availabilitySchema,
  type blockedDateSchema,
  type bookingStatusSchema,
  type meetingLinkSchema,
  minutesOf,
  type rescheduleSchema,
} from "@/lib/validation/admin/bookings";

import { type AdminContext, AdminError } from "./action";
import { audit, diffOf } from "./audit";

/**
 * Consultations admin (§8 Bookings, §7.5). Every slot change reuses the compare-and-set updates
 * of lib/booking/hold.ts, so the admin can never double-book a time a customer is paying for.
 * Customer-facing changes (meeting link, new time) send `bookingUpdatedEmail` with a fresh .ics
 * whose SEQUENCE grows, so calendars replace the earlier event.
 */

/** Days ahead the admin may reschedule to (wider than the customer window). */
const ADMIN_WINDOW_DAYS = 120;

function deliverLater(ids: string[]) {
  if (ids.length > 0) after(() => deliverOutbox({ ids }));
}

type BookingRow = {
  id: string;
  slotId: string;
  status: (typeof bookings.$inferSelect)["status"];
  topic: string | null;
  meetingLink: string | null;
  orderId: string | null;
  startsAt: Date;
  endsAt: Date;
};

async function lockBooking(tx: Executor, id: string): Promise<BookingRow> {
  const [row] = await tx
    .select({
      id: bookings.id,
      slotId: bookings.slotId,
      status: bookings.status,
      topic: bookings.topic,
      meetingLink: bookings.meetingLink,
      orderId: bookings.orderId,
      startsAt: consultationSlots.startsAt,
      endsAt: consultationSlots.endsAt,
    })
    .from(bookings)
    .innerJoin(consultationSlots, eq(consultationSlots.id, bookings.slotId))
    .where(eq(bookings.id, id))
    .for("update");
  if (!row) throw new AdminError("notFound");
  return row;
}

/** Queues the "booking updated" email (meeting link or new time) to the order's customer. */
async function enqueueUpdate(
  tx: Executor,
  b: Pick<BookingRow, "id" | "orderId" | "topic">,
  change: { startsAt: Date; endsAt: Date; meetingLink: string | null },
  now: Date,
): Promise<string | null> {
  if (!b.orderId) return null;
  const [order] = await tx
    .select({
      number: orders.number,
      name: orders.name,
      email: orders.email,
      locale: orders.locale,
    })
    .from(orders)
    .where(eq(orders.id, b.orderId));
  if (!order) return null;
  const locale: Locale = order.locale === "en" ? "en" : "ar";
  // Seconds since epoch: always larger than the confirmation's 0 and than earlier updates.
  const sequence = Math.floor(now.getTime() / 1000);
  const ics = consultationIcs(b.id, change.startsAt, change.endsAt, order.email, locale, sequence);
  return enqueueEmail(tx, {
    kind: "booking_updated",
    dedupeKey: `booking_updated:${b.id}:${crypto.randomUUID()}`,
    message: await bookingUpdatedEmail({
      locale,
      number: order.number,
      name: order.name,
      email: order.email,
      startsAt: change.startsAt,
      topic: b.topic,
      meetingLink: change.meetingLink,
      ics,
    }),
  });
}

/** Sets (or clears) the meeting link. A non-empty link is emailed to the customer with the .ics. */
export async function setMeetingLink(input: z.output<typeof meetingLinkSchema>, ctx: AdminContext) {
  const now = new Date();
  const link = input.meetingLink === "" ? null : input.meetingLink;
  const ids = await db.transaction(async (tx) => {
    const b = await lockBooking(tx, input.id);
    if (b.status !== "confirmed") throw new AdminError("conflict");
    await tx.update(bookings).set({ meetingLink: link }).where(eq(bookings.id, b.id));
    await audit(tx, ctx, {
      action: "booking.meeting_link",
      entity: "booking",
      entityId: b.id,
      diff: diffOf({ meetingLink: b.meetingLink }, { meetingLink: link }),
    });
    if (!link || link === b.meetingLink) return [];
    const id = await enqueueUpdate(
      tx,
      b,
      { startsAt: b.startsAt, endsAt: b.endsAt, meetingLink: link },
      now,
    );
    return id ? [id] : [];
  });
  deliverLater(ids);
  return { emailed: ids.length > 0 };
}

/**
 * Moves a booking to another time in the schedule. Works for a confirmed booking and for the
 * pending booking of a paid order flagged `slot_taken` (someone else got the time first).
 * The new slot is booked with a compare-and-set before the old one is released.
 */
export async function rescheduleBooking(
  input: z.output<typeof rescheduleSchema>,
  ctx: AdminContext,
) {
  const now = new Date();
  const ids = await db.transaction(async (tx) => {
    const b = await lockBooking(tx, input.id);
    let order: { status: string; flag: string | null } | undefined;
    if (b.orderId) {
      [order] = await tx
        .select({ status: orders.status, flag: orders.flag })
        .from(orders)
        .where(eq(orders.id, b.orderId))
        .for("update");
    }
    const lostSlot = b.status === "pending" && order?.status === "paid";
    if (b.status !== "confirmed" && !lostSlot) throw new AdminError("conflict");
    if (input.startsAt.getTime() === b.startsAt.getTime() && !lostSlot) {
      throw new AdminError("alreadyDone");
    }

    const starts = await schedule(now, { minNoticeHours: 0, days: ADMIN_WINDOW_DAYS, ex: tx });
    if (!starts.some((s) => s.getTime() === input.startsAt.getTime())) {
      throw new AdminError("slotTaken");
    }
    const slotId = await bookSlotAt(tx, input.startsAt, now);
    if (!slotId) throw new AdminError("slotTaken");
    if (b.status === "confirmed") await freeBookedSlot(tx, b.slotId);

    await tx.update(bookings).set({ slotId, status: "confirmed" }).where(eq(bookings.id, b.id));
    if (b.orderId && order?.flag === "slot_taken") {
      const [stillLost] = await tx
        .select({ id: bookings.id })
        .from(bookings)
        .where(
          and(
            eq(bookings.orderId, b.orderId),
            eq(bookings.status, "pending"),
            ne(bookings.id, b.id),
          ),
        )
        .limit(1);
      if (!stillLost) await tx.update(orders).set({ flag: null }).where(eq(orders.id, b.orderId));
    }
    const [slot] = await tx
      .select({ endsAt: consultationSlots.endsAt })
      .from(consultationSlots)
      .where(eq(consultationSlots.id, slotId));
    await audit(tx, ctx, {
      action: "booking.reschedule",
      entity: "booking",
      entityId: b.id,
      diff: { startsAt: [b.startsAt.toISOString(), input.startsAt.toISOString()] },
    });
    if (!input.notify) return [];
    const id = await enqueueUpdate(
      tx,
      b,
      { startsAt: input.startsAt, endsAt: slot!.endsAt, meetingLink: b.meetingLink },
      now,
    );
    return id ? [id] : [];
  });
  deliverLater(ids);
}

/** After the session: done or no-show. Only for a confirmed booking whose time has started. */
export async function setBookingStatus(
  input: z.output<typeof bookingStatusSchema>,
  ctx: AdminContext,
) {
  await db.transaction(async (tx) => {
    const b = await lockBooking(tx, input.id);
    if (b.status === input.status) throw new AdminError("alreadyDone");
    if (b.status !== "confirmed" && b.status !== "done" && b.status !== "no_show") {
      throw new AdminError("conflict");
    }
    if (b.startsAt.getTime() > Date.now()) throw new AdminError("conflict");
    await tx.update(bookings).set({ status: input.status }).where(eq(bookings.id, b.id));
    await audit(tx, ctx, {
      action: "booking.status",
      entity: "booking",
      entityId: b.id,
      diff: { status: [b.status, input.status] },
    });
  });
}

// ── Availability ────────────────────────────────────────────────────────────

/** Replaces the weekly schedule. Existing bookings are kept whatever the new hours are. */
export async function saveAvailability(
  input: z.output<typeof availabilitySchema>,
  ctx: AdminContext,
) {
  await db.transaction(async (tx) => {
    const before = await tx.select().from(availabilityRules);
    const rules = input.rules.map((r) => ({
      weekday: r.weekday,
      startMinute: minutesOf(r.start),
      endMinute: minutesOf(r.end),
      isActive: r.isActive,
    }));
    await tx.delete(availabilityRules);
    if (rules.length > 0) await tx.insert(availabilityRules).values(rules);
    const brief = (list: typeof rules) =>
      list
        .map((r) => `${r.weekday}:${r.startMinute}-${r.endMinute}${r.isActive ? "" : "(off)"}`)
        .sort()
        .join(" ");
    await audit(tx, ctx, {
      action: "availability.update",
      entity: "availability",
      diff: { rules: [brief(before), brief(rules)] },
    });
  });
}

export async function addBlockedDate(input: z.output<typeof blockedDateSchema>, ctx: AdminContext) {
  try {
    await db.transaction(async (tx) => {
      await tx.insert(blockedDates).values({ day: input.day, reason: input.reason });
      await audit(tx, ctx, {
        action: "blocked_date.add",
        entity: "blocked_date",
        entityId: input.day,
        reason: input.reason ?? undefined,
      });
    });
  } catch (error) {
    if (isDuplicateKey(error)) throw new AdminError("alreadyDone");
    throw error;
  }
}

export async function removeBlockedDate(id: string, ctx: AdminContext) {
  await db.transaction(async (tx) => {
    const [row] = await tx.select().from(blockedDates).where(eq(blockedDates.id, id));
    if (!row) throw new AdminError("notFound");
    await tx.delete(blockedDates).where(eq(blockedDates.id, id));
    await audit(tx, ctx, {
      action: "blocked_date.remove",
      entity: "blocked_date",
      entityId: row.day,
    });
  });
}

/** Closes or reopens a single time from the calendar. */
export async function toggleSlotBlock(startsAt: Date, block: boolean, ctx: AdminContext) {
  await db.transaction(async (tx) => {
    const ok = block ? await blockSlotAt(tx, startsAt) : await unblockSlotAt(tx, startsAt);
    if (!ok) throw new AdminError(block ? "slotTaken" : "alreadyDone");
    await audit(tx, ctx, {
      action: block ? "slot.block" : "slot.unblock",
      entity: "slot",
      entityId: startsAt.toISOString(),
    });
  });
}
