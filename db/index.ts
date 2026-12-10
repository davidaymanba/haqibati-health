import { drizzle } from "drizzle-orm/mysql2";
import mysql from "mysql2/promise";

import { env } from "@/lib/env";

import * as schema from "./schema";

function createPool(url: string) {
  return mysql.createPool({
    uri: url,
    timezone: "Z", // store and read datetimes as UTC
    connectionLimit: 10,
    charset: "utf8mb4",
  });
}

// Reuse the pool across hot reloads in development.
const globalForDb = globalThis as unknown as { mysqlPool?: mysql.Pool };
const pool = globalForDb.mysqlPool ?? createPool(env.DATABASE_URL);
if (env.NODE_ENV !== "production") globalForDb.mysqlPool = pool;

export const db = drizzle({ client: pool, schema, mode: "default", casing: "snake_case" });
export type Db = typeof db;
export { pool };
