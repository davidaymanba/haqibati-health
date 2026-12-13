"use server";

import { z } from "zod";

import { adminAction } from "@/lib/admin/action";
import * as customers from "@/lib/admin/customers";
import * as ops from "@/lib/admin/orders";
import { idField } from "@/lib/validation/admin/common";
import { grantUpdateSchema, orderReasonSchema } from "@/lib/validation/admin/orders";

export const markPaidAction = adminAction(
  "orders:manage",
  orderReasonSchema,
  ({ id, reason }, ctx) => ops.markPaid(id, reason, ctx),
);

export const markRefundedAction = adminAction(
  "orders:manage",
  orderReasonSchema,
  ({ id, reason }, ctx) => ops.markRefunded(id, reason, ctx),
);

export const resendConfirmationAction = adminAction(
  "orders:manage",
  z.object({ id: idField }),
  ({ id }, ctx) => ops.resendConfirmation(id, ctx),
);

export const regenerateGrantsAction = adminAction(
  "orders:manage",
  z.object({ id: idField }),
  ({ id }, ctx) => ops.regenerateGrants(id, ctx),
);

export const updateGrantAction = adminAction("orders:manage", grantUpdateSchema, ops.updateGrant);

export const resendMagicLinkAction = adminAction(
  "customers:manage",
  z.object({ id: z.string().min(1).max(64) }),
  ({ id }, ctx) => customers.resendMagicLink(id, ctx),
);
