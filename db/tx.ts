import type { MySqlRawQueryResult } from "drizzle-orm/mysql2";

import type { Db } from "./index";

/** A transaction handle, or the db itself: helpers that may run inside a transaction accept it. */
export type Tx = Parameters<Parameters<Db["transaction"]>[0]>[0];
export type Executor = Db | Tx;

/** Rows changed by an UPDATE/DELETE (mysql2 result header). Used for compare-and-set guards. */
export function affectedRows(result: MySqlRawQueryResult | unknown): number {
  const header = Array.isArray(result) ? result[0] : result;
  const n = (header as { affectedRows?: unknown } | undefined)?.affectedRows;
  if (typeof n !== "number") throw new Error("Expected a mysql2 result header with affectedRows");
  return n;
}

/** The AUTO_INCREMENT id of an INSERT. */
export function insertId(result: MySqlRawQueryResult | unknown): number {
  const header = Array.isArray(result) ? result[0] : result;
  const n = (header as { insertId?: unknown } | undefined)?.insertId;
  if (typeof n !== "number" || n === 0) throw new Error("Expected a mysql2 insertId");
  return n;
}

/** mysql2 duplicate-key error (unique index). */
export function isDuplicateKey(error: unknown): boolean {
  const e = error as { code?: string; cause?: { code?: string } } | null;
  return e?.code === "ER_DUP_ENTRY" || e?.cause?.code === "ER_DUP_ENTRY";
}
