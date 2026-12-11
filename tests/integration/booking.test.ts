import { eq } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { db } from "@/db";
import { availabilityRules, blockedDates, bookings, consultationSlots, orders } from "@/db/schema";
import { availableSlots, holdSlot, releaseExpiredHolds } from "@/lib/booking/hold";
import { riyadhDay } from "@/lib/booking/time";
import { createOrder } from "@/lib/commerce/orders";
import { handleProcessedCallback } from "@/lib/paymob/webhook";

import { cleanupFixtures, makeProduct, paymobCallback, uniqueEmail } from "../helpers/commerce";

const SECRET = process.env.PAYMOB_HMAC_SECRET!;
// A fixed "now" far from today's real slots, so other tests' holds never interfere.
const NOW = new Date("2031-03-02T06:00:00Z"); // Sunday 09:00 Riyadh
const MIN = 60_000;

beforeAll(async () => {
  await db.delete(availabilityRules);
  // Every day 17:00–20:00 Riyadh → three slots a day.
  await db
    .insert(availabilityRules)
    .values(
      Array.from({ length: 7 }, (_, weekday) => ({
        weekday,
        startMinute: 17 * 60,
        endMinute: 20 * 60,
      })),
    );
});

afterAll(cleanupFixtures);

async function bookOrder(startsAt: Date, now: Date) {
  const consultation = await makeProduct("consultation", 50000);
  const bookingId = crypto.randomUUID();
  const hold = await holdSlot(startsAt, bookingId, now);
  if (!hold.ok) throw new Error("hold failed");
  const result = await createOrder(
    {
      locale: "ar",
      name: "Booker",
      email: uniqueEmail("book"),
      phone: null,
      userId: null,
      lines: [consultation],
      booking: { id: bookingId, slotId: hold.slotId, topic: "Course planning", notes: null },
    },
    now,
  );
  if (!result.ok) throw new Error(result.error);
  return { order: result.order, bookingId, slotId: hold.slotId };
}

describe("slot availability", () => {
  it("lists slots after the minimum notice, minus blocked days", async () => {
    const slots = await availableSlots(NOW);
    // 24h notice: nothing on Sunday 2 March, the first slot is Monday 17:00 Riyadh.
    expect(slots[0]?.toISOString()).toBe("2031-03-03T14:00:00.000Z");
    await db.insert(blockedDates).values({ day: "2031-03-03" });
    const after = await availableSlots(NOW);
    expect(after.some((s) => riyadhDay(s) === "2031-03-03")).toBe(false);
    await db.delete(blockedDates).where(eq(blockedDates.day, "2031-03-03"));
  });

  it("refuses a time that is not in the schedule", async () => {
    const offGrid = new Date("2031-03-04T14:30:00Z");
    expect(await holdSlot(offGrid, crypto.randomUUID(), NOW)).toEqual({
      ok: false,
      error: "unavailable",
    });
  });
});

describe("slot holds", () => {
  it("gives a slot to exactly one of two simultaneous customers", async () => {
    const start = new Date("2031-03-05T14:00:00Z");
    const results = await Promise.all([
      holdSlot(start, crypto.randomUUID(), NOW),
      holdSlot(start, crypto.randomUUID(), NOW),
    ]);
    expect(results.filter((r) => r.ok)).toHaveLength(1);
    const listed = await availableSlots(NOW);
    expect(listed.some((s) => s.getTime() === start.getTime())).toBe(false);
  });

  it("releases an expired hold so someone else can take it", async () => {
    const start = new Date("2031-03-06T14:00:00Z");
    expect((await holdSlot(start, "first", NOW)).ok).toBe(true);
    const later = new Date(NOW.getTime() + 16 * MIN);
    // Expired holds are taken over directly…
    expect((await holdSlot(start, "second", later)).ok).toBe(true);
    // …and released in bulk by the cleanup.
    const muchLater = new Date(NOW.getTime() + 40 * MIN);
    expect(await releaseExpiredHolds(muchLater)).toBeGreaterThanOrEqual(1);
    const [slot] = await db
      .select()
      .from(consultationSlots)
      .where(eq(consultationSlots.startsAt, start));
    expect(slot?.status).toBe("open");
  });

  it("payment within the hold books the slot and confirms the booking", async () => {
    const start = new Date("2031-03-07T14:00:00Z");
    const { order, bookingId, slotId } = await bookOrder(start, NOW);
    const { body, hmac } = paymobCallback(order);
    const outcome = await handleProcessedCallback(
      body,
      hmac,
      SECRET,
      new Date(NOW.getTime() + 5 * MIN),
    );
    expect(outcome.result).toBe("fulfilled");
    const [slot] = await db
      .select()
      .from(consultationSlots)
      .where(eq(consultationSlots.id, slotId));
    const [booking] = await db.select().from(bookings).where(eq(bookings.id, bookingId));
    expect(slot?.status).toBe("booked");
    expect(booking?.status).toBe("confirmed");
    // Booking emails carry the calendar file.
    expect(outcome.outboxIds.length).toBeGreaterThanOrEqual(2);
  });

  it("late payment after someone else took the slot: paid, but flagged for the owner", async () => {
    const start = new Date("2031-03-08T14:00:00Z");
    const { order, bookingId } = await bookOrder(start, NOW);
    const later = new Date(NOW.getTime() + 20 * MIN);
    expect((await holdSlot(start, "other-customer", later)).ok).toBe(true);

    const { body, hmac } = paymobCallback(order);
    expect((await handleProcessedCallback(body, hmac, SECRET, later)).result).toBe("fulfilled");
    const [row] = await db.select().from(orders).where(eq(orders.id, order.id));
    const [booking] = await db.select().from(bookings).where(eq(bookings.id, bookingId));
    expect(row).toMatchObject({ status: "paid", flag: "slot_taken" });
    expect(booking?.status).toBe("pending");
  });

  it("late payment while the slot is still free books it anyway", async () => {
    const start = new Date("2031-03-09T14:00:00Z");
    const { order, slotId } = await bookOrder(start, NOW);
    const later = new Date(NOW.getTime() + 30 * MIN);
    await releaseExpiredHolds(later);
    const { body, hmac } = paymobCallback(order);
    await handleProcessedCallback(body, hmac, SECRET, later);
    const [slot] = await db
      .select()
      .from(consultationSlots)
      .where(eq(consultationSlots.id, slotId));
    expect(slot?.status).toBe("booked");
  });
});

describe("cleanup", () => {
  it("cancels abandoned orders but a late payment still fulfils them", async () => {
    const { runCleanup, STALE_ORDER_MS } = await import("@/lib/commerce/cleanup");
    const kit = await makeProduct("kit", 1000);
    const created = await createOrder({
      locale: "ar",
      name: "Late",
      email: uniqueEmail("late"),
      phone: null,
      userId: null,
      lines: [kit],
    });
    if (!created.ok) throw new Error(created.error);
    const result = await runCleanup(new Date(Date.now() + STALE_ORDER_MS + MIN));
    expect(result.ordersCancelled).toBeGreaterThanOrEqual(1);
    const [cancelled] = await db.select().from(orders).where(eq(orders.id, created.order.id));
    expect(cancelled?.status).toBe("cancelled");

    const { body, hmac } = paymobCallback(created.order);
    expect((await handleProcessedCallback(body, hmac, SECRET)).result).toBe("fulfilled");
  });
});
