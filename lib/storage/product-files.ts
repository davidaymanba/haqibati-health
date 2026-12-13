import { basename, extname } from "node:path";

import { and, eq, max } from "drizzle-orm";

import { db } from "@/db";
import { productFiles, products } from "@/db/schema";

import { putObject } from "./r2";

/**
 * Adds a deliverable file to a product (§7.3). Used by scripts/upload-product-file.ts now and by
 * the admin Files tab in Phase 5. Re-uploading a file with the same name creates a new version;
 * grants always point at the latest version (lib/commerce/orders.ts).
 */

export const MAX_FILE_BYTES = 500 * 1024 * 1024;

/** Allowed deliverables, by extension → MIME. Anything else is refused (§11 uploads). */
export const ALLOWED_TYPES: Record<string, string> = {
  ".pdf": "application/pdf",
  ".zip": "application/zip",
  ".pptx": "application/vnd.openxmlformats-officedocument.presentationml.presentation",
  ".docx": "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  ".xlsx": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  ".ppt": "application/vnd.ms-powerpoint",
  ".doc": "application/msword",
  ".xls": "application/vnd.ms-excel",
  ".mp4": "video/mp4",
  ".png": "image/png",
  ".jpg": "image/jpeg",
};

/** Public images (bag contents previews, OG images, testimonial photos): small, images only. */
export const IMAGE_TYPES: Record<string, string> = {
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".webp": "image/webp",
};
export const MAX_IMAGE_BYTES = 5 * 1024 * 1024;

/** Magic bytes for the formats we can recognise, so a renamed file is caught. */
export function sniff(bytes: Uint8Array): string | null {
  const head = Buffer.from(bytes.subarray(0, 8));
  if (head.subarray(0, 5).toString("latin1") === "%PDF-") return "pdf";
  if (head[0] === 0x50 && head[1] === 0x4b && head[2] === 0x03 && head[3] === 0x04) return "zip"; // zip/pptx/docx/xlsx
  if (head[0] === 0xd0 && head[1] === 0xcf && head[2] === 0x11 && head[3] === 0xe0) return "ole"; // ppt/doc/xls
  if (head[0] === 0x89 && head.subarray(1, 4).toString("latin1") === "PNG") return "png";
  if (head[0] === 0xff && head[1] === 0xd8) return "jpg";
  if (head.subarray(4, 8).toString("latin1") === "ftyp") return "mp4";
  if (
    head.subarray(0, 4).toString("latin1") === "RIFF" &&
    Buffer.from(bytes.subarray(8, 12)).toString("latin1") === "WEBP"
  ) {
    return "webp";
  }
  return null;
}

const FAMILY: Record<string, string> = {
  ".pdf": "pdf",
  ".zip": "zip",
  ".pptx": "zip",
  ".docx": "zip",
  ".xlsx": "zip",
  ".ppt": "ole",
  ".doc": "ole",
  ".xls": "ole",
  ".mp4": "mp4",
  ".png": "png",
  ".jpg": "jpg",
  ".jpeg": "jpg",
  ".webp": "webp",
};

/** Extension + magic-byte check on the first bytes of an upload. Size is checked while streaming. */
export function checkHead(
  filename: string,
  head: Uint8Array,
  allowed: Record<string, string>,
): { mime: string } | { error: "type" | "empty" | "contents" } {
  const ext = extname(filename).toLowerCase();
  const mime = allowed[ext];
  if (!mime) return { error: "type" };
  if (head.byteLength === 0) return { error: "empty" };
  if (sniff(head) !== FAMILY[ext]) return { error: "contents" };
  return { mime };
}

export async function nextFileVersion(productId: string, filename: string): Promise<number> {
  const [current] = await db
    .select({ version: max(productFiles.version) })
    .from(productFiles)
    .where(and(eq(productFiles.productId, productId), eq(productFiles.filename, filename)));
  return (current?.version ?? 0) + 1;
}

/** Storage key for a deliverable: unique per upload, so versions never overwrite each other. */
export function productFileKey(productId: string, filename: string): string {
  return `products/${productId}/${crypto.randomUUID()}/${filename}`;
}

export function checkFile(
  filename: string,
  bytes: Uint8Array,
): { mime: string } | { error: string } {
  const ext = extname(filename).toLowerCase();
  const mime = ALLOWED_TYPES[ext];
  if (!mime) return { error: `File type ${ext || "(none)"} is not allowed` };
  if (bytes.byteLength === 0) return { error: "File is empty" };
  if (bytes.byteLength > MAX_FILE_BYTES) return { error: "File is larger than 500 MB" };
  if (sniff(bytes) !== FAMILY[ext]) return { error: `Contents do not look like a ${ext} file` };
  return { mime };
}

export async function addProductFile(productSlug: string, filename: string, bytes: Uint8Array) {
  const name = basename(filename);
  const checked = checkFile(name, bytes);
  if ("error" in checked) throw new Error(checked.error);
  const [product] = await db
    .select({ id: products.id })
    .from(products)
    .where(eq(products.slug, productSlug))
    .limit(1);
  if (!product) throw new Error(`No product with slug ${productSlug}`);

  const version = await nextFileVersion(product.id, name);
  const key = productFileKey(product.id, name);
  await putObject(key, bytes, checked.mime);
  const id = crypto.randomUUID();
  await db.insert(productFiles).values({
    id,
    productId: product.id,
    r2Key: key,
    filename: name,
    size: bytes.byteLength,
    mime: checked.mime,
    version,
  });
  return { id, key, version };
}
