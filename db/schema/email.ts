import { index, int, json, mysqlEnum, mysqlTable, varchar } from "drizzle-orm/mysql-core";

import { createdAt, id, utc } from "./_helpers";

export const OUTBOX_STATUSES = ["pending", "sent", "failed"] as const;

export type OutboxAttachment = { filename: string; content: string; contentType: string };
export type OutboxPayload = {
  to: string;
  subject: string;
  text: string;
  html?: string;
  replyTo?: string;
  /** Text attachments only (e.g. .ics), stored inline. */
  attachments?: OutboxAttachment[];
};

/**
 * Transactional outbox: emails that must not be lost (order confirmation, booking) are written
 * in the same DB transaction as the change that causes them, then sent after the response and
 * retried by /api/cron/cleanup until `maxAttempts`.
 */
export const emailOutbox = mysqlTable(
  "email_outbox",
  {
    id: id(),
    /** e.g. "order_confirmation", "booking_confirmed". */
    kind: varchar({ length: 64 }).notNull(),
    /** De-duplicates: one email per kind and subject, e.g. "order_confirmation:{orderId}". */
    dedupeKey: varchar({ length: 191 }).notNull().unique(),
    payload: json().$type<OutboxPayload>().notNull(),
    status: mysqlEnum(OUTBOX_STATUSES).notNull().default("pending"),
    attempts: int({ unsigned: true }).notNull().default(0),
    lastError: varchar({ length: 1000 }),
    nextAttemptAt: utc()
      .notNull()
      .$defaultFn(() => new Date()),
    sentAt: utc(),
    createdAt: createdAt(),
  },
  (t) => [index("email_outbox_status_next_idx").on(t.status, t.nextAttemptAt)],
);
