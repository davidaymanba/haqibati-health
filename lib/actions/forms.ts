"use server";

import { headers } from "next/headers";

import { db } from "@/db";
import { leads } from "@/db/schema";
import { contactNotificationEmail } from "@/lib/email/templates";
import { sendEmail } from "@/lib/email/send";
import { env } from "@/lib/env";
import { clientIp, rateLimit } from "@/lib/rate-limit";
import { contactSchema, localeSchema, quizLeadSchema } from "@/lib/validation/site";

/**
 * Public form actions. The locale is passed explicitly: next/root-params is not available
 * in Server Actions (see CLAUDE.md). Error values are keys under Forms.errors.*.
 */
export type FormResult = { ok: true } | { ok: false; error: "invalid" | "rateLimited" | "generic" };

const HOUR = 60 * 60 * 1000;

export async function submitContact(locale: string, input: unknown): Promise<FormResult> {
  const lang = localeSchema.safeParse(locale);
  const parsed = contactSchema.safeParse(input);
  if (!lang.success || !parsed.success) return { ok: false, error: "invalid" };
  const data = parsed.data;
  // Honeypot filled: pretend it worked, store nothing.
  if (data.website) return { ok: true };

  const ip = clientIp(await headers());
  if (!(await rateLimit(`contact:${ip}`, { limit: 5, windowMs: HOUR })).ok) {
    return { ok: false, error: "rateLimited" };
  }

  try {
    await db.insert(leads).values({
      email: data.email,
      name: data.name,
      phone: data.phone || null,
      message: data.message,
      source: "contact",
      locale: lang.data,
    });
  } catch (error) {
    console.error("[contact] could not store message", error);
    return { ok: false, error: "generic" };
  }

  if (env.CONTACT_TO) {
    try {
      await sendEmail(
        await contactNotificationEmail(env.CONTACT_TO, {
          name: data.name,
          email: data.email,
          phone: data.phone || undefined,
          message: data.message,
          locale: lang.data,
        }),
      );
    } catch (error) {
      // The message is stored; a failed notification must not lose it or fail the visitor.
      console.error("[contact] notification email failed", error);
    }
  }
  return { ok: true };
}

export async function submitQuizLead(locale: string, input: unknown): Promise<FormResult> {
  const lang = localeSchema.safeParse(locale);
  const parsed = quizLeadSchema.safeParse(input);
  if (!lang.success || !parsed.success) return { ok: false, error: "invalid" };
  if (parsed.data.website) return { ok: true };

  const ip = clientIp(await headers());
  if (!(await rateLimit(`quiz-lead:${ip}`, { limit: 10, windowMs: HOUR })).ok) {
    return { ok: false, error: "rateLimited" };
  }
  try {
    await db.insert(leads).values({
      email: parsed.data.email,
      source: "quiz:bls",
      locale: lang.data,
      marketingConsent: parsed.data.marketingConsent,
    });
    return { ok: true };
  } catch (error) {
    console.error("[quiz] could not store lead", error);
    return { ok: false, error: "generic" };
  }
}
