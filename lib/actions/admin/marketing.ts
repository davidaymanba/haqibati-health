"use server";

import { z } from "zod";

import { adminAction } from "@/lib/admin/action";
import * as ops from "@/lib/admin/marketing";
import { idField } from "@/lib/validation/admin/common";
import { couponActiveSchema, couponSchema, redirectSchema } from "@/lib/validation/admin/marketing";

export const saveCouponAction = adminAction("coupons:manage", couponSchema, ops.saveCoupon);

export const setCouponActiveAction = adminAction(
  "coupons:manage",
  couponActiveSchema,
  ops.setCouponActive,
);

export const deleteCouponAction = adminAction(
  "coupons:manage",
  z.object({ id: idField }),
  ({ id }, ctx) => ops.deleteCoupon(id, ctx),
);

export const saveRedirectAction = adminAction("redirects:manage", redirectSchema, ops.saveRedirect);

export const deleteRedirectAction = adminAction(
  "redirects:manage",
  z.object({ id: idField }),
  ({ id }, ctx) => ops.deleteRedirect(id, ctx),
);
