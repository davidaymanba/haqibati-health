import { z } from "zod";

/**
 * Shared client/server schemas. Error messages are message KEYS (Auth.errors.* / Admin.errors.*),
 * translated by the form that renders them.
 */
export const emailField = z
  .string()
  .trim()
  .toLowerCase()
  .pipe(z.email({ error: "invalidEmail" }));

export const magicLinkSchema = z.object({ email: emailField });

export const signInSchema = z.object({
  email: emailField,
  password: z.string().min(1, { error: "passwordRequired" }),
});

export const signUpSchema = z.object({
  name: z.string().trim().min(1, { error: "nameRequired" }).max(255),
  email: emailField,
  password: z.string().min(10, { error: "passwordTooShort" }).max(128),
});

export const totpSchema = z.object({
  code: z
    .string()
    .trim()
    .regex(/^\d{6}$/, { error: "codeFormat" }),
  trustDevice: z.boolean(),
});

export const backupCodeSchema = z.object({
  code: z.string().trim().min(6, { error: "invalidCode" }),
});

export const passwordConfirmSchema = z.object({
  password: z.string().min(1, { error: "passwordRequired" }),
});

export type MagicLinkInput = z.infer<typeof magicLinkSchema>;
export type SignInInput = z.infer<typeof signInSchema>;
export type SignUpInput = z.infer<typeof signUpSchema>;

/**
 * Where to return after signing in. Only these internal pages are accepted (never a full URL),
 * so the parameter cannot become an open redirect.
 */
export function safeNextPath(value: string | null | undefined): string {
  return value &&
    /^\/(checkout|cart|consultation|account(\/(orders|downloads|videos|bookings))?)$/.test(value)
    ? value
    : "/account";
}
