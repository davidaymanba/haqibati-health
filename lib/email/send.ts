import nodemailer, { type Transporter } from "nodemailer";
import { Resend } from "resend";

import { env } from "@/lib/env";

export type EmailAttachment = { filename: string; content: string; contentType: string };

export type EmailMessage = {
  to: string;
  subject: string;
  text: string;
  html?: string;
  replyTo?: string;
  attachments?: EmailAttachment[];
};

/** In tests, emails are captured here instead of being sent. */
export const testOutbox: EmailMessage[] = [];

let transporter: Transporter | undefined;
let resend: Resend | undefined;

function smtp(): Transporter {
  if (!env.SMTP_URL) {
    throw new Error(
      "No email transport configured: set RESEND_API_KEY (production) or SMTP_URL (dev).",
    );
  }
  transporter ??= nodemailer.createTransport(env.SMTP_URL);
  return transporter;
}

/**
 * Sends one email: captured in tests, Resend when RESEND_API_KEY is set, SMTP (Mailpit) otherwise.
 * `idempotencyKey` lets Resend drop a retry of an email it already accepted (outbox retries).
 */
export async function sendEmail(
  message: EmailMessage,
  options: { idempotencyKey?: string } = {},
): Promise<void> {
  if (env.NODE_ENV === "test") {
    testOutbox.push(message);
    return;
  }
  if (env.RESEND_API_KEY) {
    resend ??= new Resend(env.RESEND_API_KEY);
    const { error } = await resend.emails.send(
      {
        from: env.EMAIL_FROM,
        to: message.to,
        subject: message.subject,
        text: message.text,
        html: message.html,
        replyTo: message.replyTo,
        attachments: message.attachments?.map((a) => ({
          filename: a.filename,
          content: Buffer.from(a.content, "utf8"),
          contentType: a.contentType,
        })),
      },
      options.idempotencyKey ? { idempotencyKey: options.idempotencyKey } : undefined,
    );
    if (error) throw new Error(`Resend: ${error.name}: ${error.message}`);
    return;
  }
  await smtp().sendMail({ from: env.EMAIL_FROM, ...message });
}
