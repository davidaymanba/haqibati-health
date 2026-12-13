import { z } from "zod";

import { STAFF_ROLES } from "@/lib/auth/roles";
import { emailField } from "@/lib/validation/auth";

export const inviteSchema = z.object({ email: emailField, role: z.enum(STAFF_ROLES) });

export const acceptInviteSchema = z
  .object({
    token: z.string().regex(/^[A-Za-z0-9_-]{43}$/, "invalid"),
    name: z.string().trim().min(1, "required").max(255, "tooLong"),
    password: z.string().min(10, "passwordTooShort").max(128, "tooLong"),
    confirm: z.string(),
  })
  .refine((v) => v.password === v.confirm, { message: "passwordMismatch", path: ["confirm"] });
export type AcceptInviteInput = z.input<typeof acceptInviteSchema>;

/** "customer" removes the person from the team (their account stays, without admin access). */
export const roleChangeSchema = z.object({
  userId: z.string().min(1).max(64),
  role: z.enum([...STAFF_ROLES, "customer"]),
});

export const suspendSchema = z.object({
  userId: z.string().min(1).max(64),
  suspended: z.boolean(),
});
