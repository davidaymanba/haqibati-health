import { drizzle } from "drizzle-orm/mysql2";
import { migrate } from "drizzle-orm/mysql2/migrator";
import mysql from "mysql2/promise";

/** Applies pending migrations from db/migrations. Usage: pnpm db:migrate */
export async function runMigrations(url: string) {
  // A single connection (not a pool) for DDL, as recommended by Drizzle.
  const connection = await mysql.createConnection({ uri: url, multipleStatements: true });
  try {
    await migrate(drizzle({ client: connection }), { migrationsFolder: "./db/migrations" });
  } finally {
    await connection.end();
  }
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error("DATABASE_URL is not set");
  await runMigrations(url);
  console.log("✓ migrations applied");
}
