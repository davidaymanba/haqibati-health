import { datetime, int, varchar } from "drizzle-orm/mysql-core";

/** UUID primary key (same shape as Better Auth ids). */
export const id = () =>
  varchar({ length: 36 })
    .primaryKey()
    .$defaultFn(() => crypto.randomUUID());

/** Foreign-key column holding a UUID. */
export const ref = () => varchar({ length: 36 });

/** Foreign key to Better Auth's user.id (varchar 64, see db/schema/auth.ts). */
export const userRef = () => varchar({ length: 64 });

/** UTC datetime with millisecond precision (no 2038 limit, unlike TIMESTAMP). */
export const utc = () => datetime({ mode: "date", fsp: 3 });

/** Money in halalas (SAR × 100). Never floats. */
export const money = () => int({ unsigned: true });

export const createdAt = () =>
  utc()
    .notNull()
    .$defaultFn(() => new Date());

export const updatedAt = () =>
  utc()
    .notNull()
    .$defaultFn(() => new Date())
    .$onUpdate(() => new Date());
