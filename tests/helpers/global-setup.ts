import mysql from "mysql2/promise";
import { loadEnv } from "vite";

import { runMigrations } from "../../db/migrate";

/** Fresh schema in haqibati_test before every test run. Refuses any other database. */
export default async function setup() {
  const { DATABASE_URL: url } = loadEnv("test", process.cwd(), "");
  if (!url || !new URL(url).pathname.endsWith("_test")) {
    throw new Error(`Refusing to reset a non-test database: ${url}`);
  }
  const connection = await mysql.createConnection({ uri: url, multipleStatements: true });
  try {
    const [rows] = await connection.query<mysql.RowDataPacket[]>(
      "SELECT table_name AS name FROM information_schema.tables WHERE table_schema = DATABASE()",
    );
    const drops = rows.map((r) => `DROP TABLE IF EXISTS \`${String(r.name)}\`;`).join("\n");
    await connection.query(`SET FOREIGN_KEY_CHECKS = 0;\n${drops}\nSET FOREIGN_KEY_CHECKS = 1;`);
  } finally {
    await connection.end();
  }
  await runMigrations(url);
}
