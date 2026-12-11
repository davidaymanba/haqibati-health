import {
  CreateBucketCommand,
  HeadBucketCommand,
  PutObjectCommand,
  S3Client,
} from "@aws-sdk/client-s3";
import mysql from "mysql2/promise";

import { E2E_FILES, E2E_S3 } from "./commerce-env";

/**
 * Commerce fixtures for e2e: a bucket in the local S3 (RustFS) and one small PDF on each product
 * the tests buy. Rows are tagged with the "e2e/" key prefix and replaced on every run.
 */
export default async function globalSetup() {
  const s3 = new S3Client({
    region: "us-east-1", // local S3 servers want a real region name; R2 uses "auto"
    endpoint: E2E_S3.endpoint,
    forcePathStyle: true,
    credentials: { accessKeyId: E2E_S3.accessKeyId, secretAccessKey: E2E_S3.secretAccessKey },
  });
  try {
    await s3.send(new HeadBucketCommand({ Bucket: E2E_S3.bucket }));
  } catch {
    await s3.send(new CreateBucketCommand({ Bucket: E2E_S3.bucket }));
  }

  const db = await mysql.createConnection({ uri: process.env.DATABASE_URL!, timezone: "Z" });
  try {
    await db.query("DELETE FROM product_files WHERE r2_key LIKE 'e2e/%'");
    for (const { slug, filename } of E2E_FILES) {
      const [rows] = await db.query<mysql.RowDataPacket[]>(
        "SELECT id FROM products WHERE slug = ?",
        [slug],
      );
      const productId = rows[0]?.id as string | undefined;
      if (!productId) throw new Error(`e2e: product ${slug} is missing; run pnpm db:seed`);
      const body = Buffer.from(`%PDF-1.4\n% e2e fixture for ${slug}\n%%EOF\n`);
      const key = `e2e/${slug}/${filename}`;
      await s3.send(
        new PutObjectCommand({
          Bucket: E2E_S3.bucket,
          Key: key,
          Body: body,
          ContentType: "application/pdf",
        }),
      );
      await db.query(
        "INSERT INTO product_files (id, product_id, r2_key, filename, size, mime, version, created_at) VALUES (UUID(), ?, ?, ?, ?, 'application/pdf', 1, UTC_TIMESTAMP(3))",
        [productId, key, filename, body.length],
      );
    }
  } finally {
    await db.end();
  }
}
