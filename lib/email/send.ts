import nodemailer, { type Transporter } from "nodemailer";

import { env } from "@/lib/env";

export type EmailMessage = {
  to: string;
  subject: string;
  text: string;
  html?: string;
};

/** In tests, emails are captured here instead of being sent. */
export const testOutbox: EmailMessage[] = [];

let transporter: Transporter | undefined;

function getTransporter(): Transporter {
  if (!env.SMTP_URL) {
    // Phase 4 adds the Resend transport for production.
    throw new Error("No email transport configured: set SMTP_URL (dev) or Resend (Phase 4).");
  }
  transporter ??= nodemailer.createTransport(env.SMTP_URL);
  return transporter;
}

export async function sendEmail(message: EmailMessage): Promise<void> {
  if (env.NODE_ENV === "test") {
    testOutbox.push(message);
    return;
  }
  await getTransporter().sendMail({ from: env.EMAIL_FROM, ...message });
}
