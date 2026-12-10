import { z } from "zod";

import { emailField } from "./auth";

/**
 * Public-form schemas, shared by the client form and the server action.
 * Error messages are keys under Forms.errors.*.
 * `website` is a honeypot: real people never see or fill it (§11).
 */
const honeypot = z.string().max(0).optional().or(z.literal(""));

export const contactSchema = z.object({
  name: z.string().trim().min(2, { error: "nameRequired" }).max(120, { error: "tooLong" }),
  email: emailField,
  phone: z
    .string()
    .trim()
    .max(32, { error: "tooLong" })
    .regex(/^[+\d][\d\s()-]{5,}$/, { error: "invalidPhone" })
    .optional()
    .or(z.literal("")),
  message: z.string().trim().min(10, { error: "messageTooShort" }).max(4000, { error: "tooLong" }),
  website: honeypot,
});
export type ContactInput = z.infer<typeof contactSchema>;

export const quizLeadSchema = z.object({
  email: emailField,
  marketingConsent: z.boolean().default(false),
  website: honeypot,
});
export type QuizLeadInput = z.infer<typeof quizLeadSchema>;

export const localeSchema = z.enum(["ar", "en"]);
