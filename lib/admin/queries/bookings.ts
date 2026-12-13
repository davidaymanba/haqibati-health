import "server-only";

import { and, asc, desc, eq, gte, inArray, lt, ne, or } from "drizzle-orm";

import { db } from "@/db";
import {
  auditLog,
  availabilityRules,
  blockedDates,
  bookings,
  consultationSlots,
  orders,
  user,
} from "@/db/schema";
import { schedule } from "@/lib/booking/hold";
import { generateSlotStarts } from "@/lib/booking/slots";
import { addDays, riyadhDay, riyadhToUtc } from "@/lib/booking/time";

import { buildCalendar, type CalendarBooking, calendarRange, type CalendarView } from "../calendar";

/** Calendar days for a week or month view around `day` (Riyadh). */
export async function bookingCalendar(view: CalendarView, day: string, now = new Date()) {
  const { from, days } = calendarRange(view, day);
  const start = riyadhToUtc(from, 0);
  const end = riyadhToUtc(addDays(from, days), 0);
  const [rules, blocked, rows] = await Promise.all([
    db.select().from(availabilityRules),
    db.select({ day: blockedDates.day }).from(blockedDates),
    db
      .select({
        id: consultationSlots.id,
        startsAt: consultationSlots.startsAt,
        status: consultationSlots.status,
        holdExpiresAt: consultationSlots.holdExpiresAt,
      })
      .from(consultationSlots)
      .where(
        and(
          gte(consultationSlots.startsAt, start),
          lt(consultationSlots.startsAt, end),
          ne(consultationSlots.status, "open"),
        ),
      ),
  ]);
  const scheduled = generateSlotStarts({
    rules,
    blockedDays: new Set(blocked.map((b) => b.day)),
    now: start,
    days: days - 1,
    minNoticeHours: 0,
  });

  // The booking that owns each slot: confirmed/done/no-show for booked slots, the holder for holds.
  const bookingBySlot = new Map<string, CalendarBooking>();
  if (rows.length > 0) {
    const list = await db
      .select({
        id: bookings.id,
        slotId: bookings.slotId,
        status: bookings.status,
        name: orders.name,
      })
      .from(bookings)
      .leftJoin(orders, eq(orders.id, bookings.orderId))
      .where(
        and(
          inArray(
            bookings.slotId,
            rows.map((r) => r.id),
          ),
          ne(bookings.status, "cancelled"),
        ),
      )
      .orderBy(asc(bookings.createdAt));
    for (const b of list) {
      const prev = bookingBySlot.get(b.slotId);
      // A confirmed (or finished) booking wins over an older pending one on the same slot.
      if (!prev || b.status !== "pending") {
        bookingBySlot.set(b.slotId, { id: b.id, name: b.name, status: b.status });
      }
    }
  }
  return {
    from,
    days: buildCalendar({
      from,
      days,
      scheduled,
      rows: rows.map((r) => ({ ...r, booking: bookingBySlot.get(r.id) ?? null })),
      now,
    }),
  };
}

/** Things the owner must act on: lost slots on paid orders, and past sessions without outcome. */
export async function bookingAttention(now = new Date()) {
  const [lost, outcome] = await Promise.all([
    db
      .select({
        bookingId: bookings.id,
        orderId: orders.id,
        number: orders.number,
        name: orders.name,
        startsAt: consultationSlots.startsAt,
      })
      .from(bookings)
      .innerJoin(orders, eq(orders.id, bookings.orderId))
      .innerJoin(consultationSlots, eq(consultationSlots.id, bookings.slotId))
      .where(
        and(
          eq(orders.flag, "slot_taken"),
          eq(orders.status, "paid"),
          eq(bookings.status, "pending"),
        ),
      )
      .orderBy(asc(consultationSlots.startsAt)),
    db
      .select({
        bookingId: bookings.id,
        name: orders.name,
        startsAt: consultationSlots.startsAt,
      })
      .from(bookings)
      .innerJoin(consultationSlots, eq(consultationSlots.id, bookings.slotId))
      .leftJoin(orders, eq(orders.id, bookings.orderId))
      .where(and(eq(bookings.status, "confirmed"), lt(consultationSlots.startsAt, now)))
      .orderBy(desc(consultationSlots.startsAt))
      .limit(20),
  ]);
  return { lost, outcome };
}

export async function getBookingDetail(id: string) {
  const [b] = await db
    .select({
      id: bookings.id,
      status: bookings.status,
      topic: bookings.topic,
      notes: bookings.notes,
      meetingLink: bookings.meetingLink,
      createdAt: bookings.createdAt,
      startsAt: consultationSlots.startsAt,
      endsAt: consultationSlots.endsAt,
      slotStatus: consultationSlots.status,
      orderId: orders.id,
      orderNumber: orders.number,
      orderStatus: orders.status,
      orderFlag: orders.flag,
      name: orders.name,
      email: orders.email,
      phone: orders.phone,
      locale: orders.locale,
      userId: bookings.userId,
      customerRole: user.role,
    })
    .from(bookings)
    .innerJoin(consultationSlots, eq(consultationSlots.id, bookings.slotId))
    .leftJoin(orders, eq(orders.id, bookings.orderId))
    .leftJoin(user, eq(user.id, bookings.userId))
    .where(eq(bookings.id, id))
    .limit(1);
  if (!b) return null;
  const history = await db
    .select({
      id: auditLog.id,
      action: auditLog.action,
      diff: auditLog.diff,
      createdAt: auditLog.createdAt,
      actor: user.name,
    })
    .from(auditLog)
    .leftJoin(user, eq(user.id, auditLog.actorId))
    .where(and(eq(auditLog.entity, "booking"), eq(auditLog.entityId, id)))
    .orderBy(desc(auditLog.createdAt))
    .limit(50);
  return { ...b, history };
}

/** Free times the admin can move a booking to (no minimum notice), grouped by Riyadh day. */
export async function rescheduleOptions(now = new Date(), days = 60) {
  const starts = await schedule(now, { minNoticeHours: 0, days });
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
  const groups = new Map<string, Date[]>();
  for (const s of starts) {
    if (takenSet.has(s.getTime())) continue;
    const day = riyadhDay(s);
    groups.set(day, [...(groups.get(day) ?? []), s]);
  }
  return [...groups.entries()].map(([day, list]) => ({ day, starts: list }));
}

export async function availabilityEditorData(now = new Date()) {
  const [rules, blocked] = await Promise.all([
    db
      .select()
      .from(availabilityRules)
      .orderBy(asc(availabilityRules.weekday), asc(availabilityRules.startMinute)),
    db
      .select()
      .from(blockedDates)
      .where(gte(blockedDates.day, riyadhDay(now)))
      .orderBy(asc(blockedDates.day)),
  ]);
  return { rules, blocked };
}
