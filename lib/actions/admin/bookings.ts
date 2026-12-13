"use server";

import { z } from "zod";

import { adminAction } from "@/lib/admin/action";
import * as ops from "@/lib/admin/bookings";
import { idField } from "@/lib/validation/admin/common";
import {
  availabilitySchema,
  blockedDateSchema,
  bookingStatusSchema,
  meetingLinkSchema,
  rescheduleSchema,
  slotSchema,
} from "@/lib/validation/admin/bookings";

export const setMeetingLinkAction = adminAction(
  "bookings:manage",
  meetingLinkSchema,
  ops.setMeetingLink,
);

export const rescheduleBookingAction = adminAction(
  "bookings:manage",
  rescheduleSchema,
  ops.rescheduleBooking,
);

export const setBookingStatusAction = adminAction(
  "bookings:manage",
  bookingStatusSchema,
  ops.setBookingStatus,
);

export const saveAvailabilityAction = adminAction(
  "bookings:manage",
  availabilitySchema,
  ops.saveAvailability,
);

export const addBlockedDateAction = adminAction(
  "bookings:manage",
  blockedDateSchema,
  ops.addBlockedDate,
);

export const removeBlockedDateAction = adminAction(
  "bookings:manage",
  z.object({ id: idField }),
  ({ id }, ctx) => ops.removeBlockedDate(id, ctx),
);

export const blockSlotAction = adminAction("bookings:manage", slotSchema, ({ startsAt }, ctx) =>
  ops.toggleSlotBlock(startsAt, true, ctx),
);

export const unblockSlotAction = adminAction("bookings:manage", slotSchema, ({ startsAt }, ctx) =>
  ops.toggleSlotBlock(startsAt, false, ctx),
);
