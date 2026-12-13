import { eq, inArray } from "drizzle-orm";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("next/headers", async () => (await import("../helpers/admin")).mockModules().headers);
vi.mock("next/cache", async () => (await import("../helpers/admin")).mockModules().cache);
vi.mock("next/server", async (importOriginal) =>
  (await import("../helpers/admin")).serverMock(importOriginal),
);
vi.mock("@/lib/auth/auth", async () => (await import("../helpers/admin")).mockModules().auth);

import { db, pool } from "@/db";
import {
  auditLog,
  availabilityRules,
  bookings,
  consultationSlots,
  emailOutbox,
  orders,
  user,
} from "@/db/schema";
import {
  blockSlotAction,
  rescheduleBookingAction,
  saveAvailabilityAction,
  setBookingStatusAction,
  setMeetingLinkAction,
} from "@/lib/actions/admin/bookings";
import { holdSlot } from "@/lib/booking/hold";
import { addDays, riyadhDay, riyadhToUtc } from "@/lib/booking/time";
import { createOrder, fulfillOrder } from "@/lib/commerce/orders";

import { cleanupAdminUsers, signInAs, signOut } from "../helpers/admin";
import { cleanupFixtures, makeProduct, uniqueEmail } from "../helpers/commerce";

/**
 * Admin consultations. These run on real time (the admin uses `new Date()`), on days a few
 * weeks ahead, every day 17:00–20:00 Riyadh. Each test uses its own day so runs never collide,
 * and afterAll removes every slot, booking and order created here.
 */

const today = riyadhDay(new Date());
const slotAt = (dayOffset: number, hour: number) =>
  riyadhToUtc(addDays(today, dayOffset), hour * 60);

const orderIds: string[] = [];
const bookingIds: string[] = [];

async function clearDay(dayOffset: number) {
  const from = slotAt(dayOffset, 0);
  const slots = await db
    .select({ id: consultationSlots.id, startsAt: consultationSlots.startsAt })
    .from(consultationSlots);
  const ids = slots
    .filter((s) => s.startsAt >= from && s.startsAt < slotAt(dayOffset + 1, 0))
    .map((s) => s.id);
  if (ids.length) {
    await db.delete(bookings).where(inArray(bookings.slotId, ids));
    await db.delete(consultationSlots).where(inArray(consultationSlots.id, ids));
  }
}

/** A paid consultation: hold → order → fulfil (as the webhook would). */
async function bookedConsultation(startsAt: Date, options: { loseSlot?: boolean } = {}) {
  const consultation = await makeProduct("consultation", 50000);
  const bookingId = crypto.randomUUID();
  const hold = await holdSlot(startsAt, bookingId);
  if (!hold.ok) throw new Error("hold failed");
  const result = await createOrder({
    locale: "ar",
    name: "حاجز",
    email: uniqueEmail("admin-book"),
    phone: null,
    userId: null,
    lines: [consultation],
    booking: { id: bookingId, slotId: hold.slotId, topic: "تخطيط", notes: null },
  });
  if (!result.ok) throw new Error(result.error);
  orderIds.push(result.order.id);
  bookingIds.push(bookingId);
  if (options.loseSlot) {
    // Someone else's payment confirmed the same time first.
    await db
      .update(consultationSlots)
      .set({ status: "booked", holdToken: null, holdExpiresAt: null })
      .where(eq(consultationSlots.id, hold.slotId));
  }
  await db.transaction((tx) => fulfillOrder(tx, result.order.id));
  return { orderId: result.order.id, bookingId, slotId: hold.slotId };
}

async function bookingOf(id: string) {
  const [b] = await db
    .select({
      status: bookings.status,
      slotId: bookings.slotId,
      meetingLink: bookings.meetingLink,
      startsAt: consultationSlots.startsAt,
    })
    .from(bookings)
    .innerJoin(consultationSlots, eq(consultationSlots.id, bookings.slotId))
    .where(eq(bookings.id, id));
  return b!;
}

async function slotStatus(id: string) {
  const [s] = await db
    .select({ status: consultationSlots.status })
    .from(consultationSlots)
    .where(eq(consultationSlots.id, id));
  return s?.status;
}

const DAYS = [30, 31, 32, 33, 34, 35];

beforeAll(async () => {
  await db.delete(availabilityRules);
  await db.insert(availabilityRules).values(
    Array.from({ length: 7 }, (_, weekday) => ({
      weekday,
      startMinute: 17 * 60,
      endMinute: 20 * 60,
    })),
  );
  for (const d of DAYS) await clearDay(d);
});

beforeEach(() => signOut());

afterAll(async () => {
  if (bookingIds.length) await db.delete(bookings).where(inArray(bookings.id, bookingIds));
  for (const d of DAYS) await clearDay(d);
  if (orderIds.length) {
    const emails = (
      await db.select({ email: orders.email }).from(orders).where(inArray(orders.id, orderIds))
    ).map((o) => o.email);
    await db.delete(orders).where(inArray(orders.id, orderIds));
    if (emails.length) await db.delete(user).where(inArray(user.email, emails));
  }
  await cleanupFixtures();
  await cleanupAdminUsers();
  await pool.end();
});

describe("booking permissions", () => {
  it("editors cannot manage consultations", async () => {
    await signInAs("editor");
    expect(await blockSlotAction({ startsAt: slotAt(30, 17).toISOString() })).toEqual({
      ok: false,
      error: "forbidden",
    });
    expect(await saveAvailabilityAction({ rules: [] })).toEqual({ ok: false, error: "forbidden" });
    expect(await db.select().from(availabilityRules)).toHaveLength(7);
  });
});

describe("reschedule", () => {
  it("moves a confirmed booking, frees the old slot and emails a new .ics", async () => {
    const { bookingId, slotId } = await bookedConsultation(slotAt(30, 17));
    expect((await bookingOf(bookingId)).status).toBe("confirmed");
    await signInAs("admin");
    const target = slotAt(30, 19);
    const result = await rescheduleBookingAction({
      id: bookingId,
      startsAt: target.toISOString(),
      notify: true,
    });
    expect(result).toEqual({ ok: true, data: undefined });
    const b = await bookingOf(bookingId);
    expect(b.startsAt.getTime()).toBe(target.getTime());
    expect(b.status).toBe("confirmed");
    expect(await slotStatus(b.slotId)).toBe("booked");
    expect(await slotStatus(slotId)).toBe("open");

    const mails = await db
      .select({ payload: emailOutbox.payload, kind: emailOutbox.kind })
      .from(emailOutbox)
      .where(eq(emailOutbox.kind, "booking_updated"));
    const mine = mails.filter((m) => JSON.stringify(m.payload).includes(bookingId));
    expect(mine).toHaveLength(1);
    const ics = JSON.stringify(mine[0]!.payload);
    expect(ics).not.toContain("SEQUENCE:0");
    expect(ics).toMatch(/SEQUENCE:\d{10}/);

    const [entry] = await db.select().from(auditLog).where(eq(auditLog.entityId, bookingId));
    expect(entry?.action).toBe("booking.reschedule");
  });

  it("refuses a time another customer is holding", async () => {
    const { bookingId } = await bookedConsultation(slotAt(31, 17));
    const taken = slotAt(31, 18);
    expect((await holdSlot(taken, crypto.randomUUID())).ok).toBe(true);
    await signInAs("admin");
    expect(
      await rescheduleBookingAction({
        id: bookingId,
        startsAt: taken.toISOString(),
        notify: false,
      }),
    ).toMatchObject({ ok: false, error: "slotTaken" });
    expect((await bookingOf(bookingId)).startsAt.getTime()).toBe(slotAt(31, 17).getTime());
  });

  it("refuses a time outside the schedule", async () => {
    const { bookingId } = await bookedConsultation(slotAt(32, 17));
    await signInAs("admin");
    expect(
      await rescheduleBookingAction({
        id: bookingId,
        startsAt: slotAt(32, 10).toISOString(),
        notify: false,
      }),
    ).toMatchObject({ ok: false, error: "slotTaken" });
  });

  it("resolves a paid order whose slot was lost", async () => {
    const { bookingId, orderId } = await bookedConsultation(slotAt(33, 17), { loseSlot: true });
    const [flagged] = await db.select().from(orders).where(eq(orders.id, orderId));
    expect(flagged?.flag).toBe("slot_taken");
    expect((await bookingOf(bookingId)).status).toBe("pending");

    await signInAs("admin");
    const target = slotAt(33, 18);
    expect(
      (
        await rescheduleBookingAction({
          id: bookingId,
          startsAt: target.toISOString(),
          notify: true,
        })
      ).ok,
    ).toBe(true);
    const b = await bookingOf(bookingId);
    expect(b.status).toBe("confirmed");
    expect(b.startsAt.getTime()).toBe(target.getTime());
    const [order] = await db.select().from(orders).where(eq(orders.id, orderId));
    expect(order?.flag).toBeNull();
  });
});

describe("booking details", () => {
  it("saves the meeting link and emails it once", async () => {
    const { bookingId } = await bookedConsultation(slotAt(34, 17));
    await signInAs("admin");
    const link = "https://meet.example.test/abc";
    expect(await setMeetingLinkAction({ id: bookingId, meetingLink: link })).toEqual({
      ok: true,
      data: { emailed: true },
    });
    // Saving the same link again does not email twice.
    expect(await setMeetingLinkAction({ id: bookingId, meetingLink: link })).toEqual({
      ok: true,
      data: { emailed: false },
    });
    expect((await bookingOf(bookingId)).meetingLink).toBe(link);
    expect(
      await setMeetingLinkAction({ id: bookingId, meetingLink: "http://insecure.test" }),
    ).toMatchObject({ ok: false, error: "invalid", fieldErrors: { meetingLink: ["httpsUrl"] } });
  });

  it("records an outcome only after the session started", async () => {
    const { bookingId } = await bookedConsultation(slotAt(34, 18));
    await signInAs("admin");
    expect(await setBookingStatusAction({ id: bookingId, status: "done" })).toMatchObject({
      ok: false,
      error: "conflict",
    });
    // Move the session into the past.
    const { slotId } = await bookingOf(bookingId);
    await db
      .update(consultationSlots)
      .set({ startsAt: new Date(Date.now() - 3600_000 * 24 * 400) })
      .where(eq(consultationSlots.id, slotId));
    expect(await setBookingStatusAction({ id: bookingId, status: "no_show" })).toEqual({
      ok: true,
      data: undefined,
    });
    expect((await bookingOf(bookingId)).status).toBe("no_show");
    await db.delete(bookings).where(eq(bookings.id, bookingId));
    await db.delete(consultationSlots).where(eq(consultationSlots.id, slotId));
  });

  it("cannot close a time that is booked", async () => {
    await signInAs("admin");
    const start = slotAt(35, 17);
    expect(await blockSlotAction({ startsAt: start.toISOString() })).toEqual({
      ok: true,
      data: undefined,
    });
    expect((await holdSlot(start, crypto.randomUUID())).ok).toBe(false);
    const { bookingId } = await bookedConsultation(slotAt(35, 18));
    expect(bookingId).toBeTruthy();
    expect(await blockSlotAction({ startsAt: slotAt(35, 18).toISOString() })).toMatchObject({
      ok: false,
      error: "slotTaken",
    });
  });
});

describe("weekly availability", () => {
  it("rejects overlapping ranges and saves a valid week", async () => {
    await signInAs("admin");
    expect(
      await saveAvailabilityAction({
        rules: [
          { weekday: 1, start: "17:00", end: "20:00", isActive: true },
          { weekday: 1, start: "19:00", end: "21:00", isActive: true },
          { weekday: 2, start: "17:00", end: "17:30", isActive: true },
        ],
      }),
    ).toMatchObject({
      ok: false,
      error: "invalid",
      fieldErrors: { "rules.1.start": ["overlap"], "rules.2.end": ["rangeTooShort"] },
    });
    const week = Array.from({ length: 7 }, (_, weekday) => ({
      weekday,
      start: "17:00",
      end: "20:00",
      isActive: true,
    }));
    expect(await saveAvailabilityAction({ rules: week })).toEqual({ ok: true, data: undefined });
    const rows = await db.select().from(availabilityRules);
    expect(rows).toHaveLength(7);
    expect(rows.every((r) => r.startMinute === 1020 && r.endMinute === 1200)).toBe(true);
  });
});
