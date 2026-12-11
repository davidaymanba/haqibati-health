import { relations } from "drizzle-orm";
import {
  boolean,
  date,
  index,
  mysqlEnum,
  mysqlTable,
  smallint,
  text,
  tinyint,
  varchar,
} from "drizzle-orm/mysql-core";

import { createdAt, id, ref, updatedAt, userRef, utc } from "./_helpers";
import { user } from "./auth";
import { orders } from "./commerce";

export const SLOT_STATUSES = ["open", "held", "booked", "blocked"] as const;
export const BOOKING_STATUSES = ["pending", "confirmed", "done", "no_show", "cancelled"] as const;

/**
 * Weekly availability (Asia/Riyadh wall-clock). Slots of 60 min are generated from these rules.
 * weekday: 0 = Sunday … 6 = Saturday. Minutes since local midnight.
 */
export const availabilityRules = mysqlTable("availability_rules", {
  id: id(),
  weekday: tinyint({ unsigned: true }).notNull(),
  startMinute: smallint({ unsigned: true }).notNull(),
  endMinute: smallint({ unsigned: true }).notNull(),
  isActive: boolean().notNull().default(true),
  createdAt: createdAt(),
});

/** Whole days the owner is unavailable (Asia/Riyadh calendar date). */
export const blockedDates = mysqlTable("blocked_dates", {
  id: id(),
  day: date({ mode: "string" }).notNull().unique(),
  reason: varchar({ length: 255 }),
  createdAt: createdAt(),
});

export const consultationSlots = mysqlTable(
  "consultation_slots",
  {
    id: id(),
    startsAt: utc().notNull().unique(),
    endsAt: utc().notNull(),
    status: mysqlEnum(SLOT_STATUSES).notNull().default("open"),
    /** 15-minute hold while the customer pays (§7.5). */
    holdExpiresAt: utc(),
    holdToken: varchar({ length: 64 }),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [index("consultation_slots_status_start_idx").on(t.status, t.startsAt)],
);

export const bookings = mysqlTable(
  "bookings",
  {
    id: id(),
    /**
     * Not unique: an unpaid booking whose hold expired keeps its row, and the slot can be held
     * again by someone else. Only one booking per slot is confirmed: confirming requires the
     * atomic open/held → booked update on consultation_slots (lib/booking/hold.ts).
     */
    slotId: ref()
      .notNull()
      .references(() => consultationSlots.id, { onDelete: "restrict" }),
    orderId: ref().references(() => orders.id, { onDelete: "set null" }),
    userId: userRef().references(() => user.id, { onDelete: "set null" }),
    topic: varchar({ length: 500 }),
    notes: text(),
    meetingLink: varchar({ length: 512 }),
    status: mysqlEnum(BOOKING_STATUSES).notNull().default("pending"),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [
    index("bookings_user_idx").on(t.userId),
    index("bookings_status_idx").on(t.status),
    index("bookings_slot_idx").on(t.slotId),
    index("bookings_order_idx").on(t.orderId),
  ],
);

export const consultationSlotsRelations = relations(consultationSlots, ({ many }) => ({
  bookings: many(bookings),
}));
export const bookingsRelations = relations(bookings, ({ one }) => ({
  slot: one(consultationSlots, { fields: [bookings.slotId], references: [consultationSlots.id] }),
  order: one(orders, { fields: [bookings.orderId], references: [orders.id] }),
  user: one(user, { fields: [bookings.userId], references: [user.id] }),
}));
