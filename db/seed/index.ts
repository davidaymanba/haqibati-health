import { db, pool } from "../index";
import { seed } from "./run";

const counts = await seed(db);
console.log("✓ seed complete", counts);
await pool.end();
