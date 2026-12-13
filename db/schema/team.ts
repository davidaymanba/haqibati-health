import { index, mysqlTable, varchar } from "drizzle-orm/mysql-core";

import { createdAt, id, userRef, utc } from "./_helpers";
import { user } from "./auth";

/**
 * Staff invitations (§8 Team, owner decision 2026-12-12). The owner invites an email with a
 * role; the person sets a password through a one-time link valid 48h, then must enrol in 2FA.
 * Only the SHA-256 of the token is stored: a database leak does not reveal usable links.
 */
export const staffInvites = mysqlTable(
  "staff_invites",
  {
    id: id(),
    email: varchar({ length: 255 }).notNull(),
    role: varchar({ length: 32 }).notNull(),
    tokenHash: varchar({ length: 64 }).notNull().unique(),
    invitedBy: userRef().references(() => user.id, { onDelete: "set null" }),
    expiresAt: utc().notNull(),
    acceptedAt: utc(),
    revokedAt: utc(),
    createdAt: createdAt(),
  },
  (t) => [index("staff_invites_email_idx").on(t.email)],
);
