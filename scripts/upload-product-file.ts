/**
 * Uploads a deliverable to the private R2 bucket and attaches it to a product, until the admin
 * Files tab exists (Phase 5).
 *
 *   pnpm upload-product-file --slug bls-aha --file "./BLS kit.zip"
 *
 * Same filename again = a new version; customers' grants follow the latest version.
 */
import { readFile } from "node:fs/promises";
import { parseArgs } from "node:util";

import { pool } from "@/db";
import { addProductFile } from "@/lib/storage/product-files";

const { values } = parseArgs({ options: { slug: { type: "string" }, file: { type: "string" } } });
if (!values.slug || !values.file) {
  console.error("Usage: pnpm upload-product-file --slug <product-slug> --file <path>");
  process.exit(1);
}

try {
  const bytes = new Uint8Array(await readFile(values.file));
  const result = await addProductFile(values.slug, values.file, bytes);
  console.log(`✓ Uploaded ${values.file} → ${result.key} (version ${result.version})`);
} catch (error) {
  console.error(`✗ ${error instanceof Error ? error.message : String(error)}`);
  process.exitCode = 1;
} finally {
  await pool.end();
}
