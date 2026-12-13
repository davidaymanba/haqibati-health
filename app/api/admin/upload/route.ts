import { extname } from "node:path";

import { eq } from "drizzle-orm";
import { NextResponse } from "next/server";
import { z } from "zod";

import { db } from "@/db";
import { productFiles, products } from "@/db/schema";
import type { AdminContext } from "@/lib/admin/action";
import { audit } from "@/lib/admin/audit";
import { AccessDeniedError, assertStaff } from "@/lib/auth/guards";
import { clientIp } from "@/lib/rate-limit";
import {
  ALLOWED_TYPES,
  IMAGE_TYPES,
  MAX_FILE_BYTES,
  MAX_IMAGE_BYTES,
  checkHead,
  nextFileVersion,
  productFileKey,
} from "@/lib/storage/product-files";
import { uploadStream } from "@/lib/storage/r2";
import { UploadTooLargeError, limitStream, peekStream } from "@/lib/storage/upload-stream";

/**
 * Admin uploads (§8 Files tab, §11 uploads): the raw file is the request body (PUT), streamed to
 * the private bucket without being held in memory. Checks: staff permission, extension
 * allow-list, magic bytes of the first chunk, and size while streaming.
 *
 *   PUT /api/admin/upload?target=file&productId=…&filename=…   deliverable → product_files
 *   PUT /api/admin/upload?target=image&scope=product|content&filename=…   public image → /api/media/…
 *
 * Nginx must allow bodies up to 500 MB on this path (Phase 7).
 */
const filename = z
  .string()
  .trim()
  .min(1)
  .max(200)
  .transform((name) => name.replace(/[/\\\u0000-\u001f]/g, "_"));

const querySchema = z.discriminatedUnion("target", [
  z.object({ target: z.literal("file"), productId: z.uuid(), filename }),
  z.object({ target: z.literal("image"), scope: z.enum(["product", "content"]), filename }),
]);

function fail(error: string, status: number) {
  return NextResponse.json({ error }, { status });
}

export async function PUT(request: Request) {
  const query = querySchema.safeParse(Object.fromEntries(new URL(request.url).searchParams));
  if (!query.success) return fail("invalid", 400);
  const q = query.data;

  let ctx: AdminContext;
  try {
    const permission =
      q.target === "image" && q.scope === "content" ? "content:manage" : "products:manage";
    const { session, role } = await assertStaff(permission);
    ctx = { userId: session.user.id, role, ip: clientIp(request.headers) };
  } catch (error) {
    if (error instanceof AccessDeniedError) return fail("forbidden", 403);
    throw error;
  }

  const declared = Number(request.headers.get("content-length") ?? "0");
  const max = q.target === "file" ? MAX_FILE_BYTES : MAX_IMAGE_BYTES;
  if (declared > max) return fail("tooLarge", 413);
  if (!request.body) return fail("empty", 400);

  if (q.target === "file") {
    const [product] = await db
      .select({ id: products.id, slug: products.slug })
      .from(products)
      .where(eq(products.id, q.productId))
      .limit(1);
    if (!product) return fail("notFound", 404);
  }

  const { head, stream } = await peekStream(request.body);
  const checked = checkHead(q.filename, head, q.target === "file" ? ALLOWED_TYPES : IMAGE_TYPES);
  if ("error" in checked) {
    await stream.cancel();
    return fail(checked.error, 415);
  }

  let size = 0;
  const body = limitStream(stream, max, (n) => (size = n));
  const key =
    q.target === "file"
      ? productFileKey(q.productId, q.filename)
      : `public/${q.scope}/${crypto.randomUUID()}${extname(q.filename).toLowerCase()}`;

  try {
    await uploadStream(key, body, checked.mime);
  } catch (error) {
    if (error instanceof UploadTooLargeError) return fail("tooLarge", 413);
    console.error("[admin upload]", error);
    return fail("storage", 502);
  }
  if (size === 0) return fail("empty", 400);

  if (q.target === "image") {
    const url = `/api/media/${key.slice("public/".length)}`;
    return NextResponse.json({ url });
  }

  const id = crypto.randomUUID();
  const version = await nextFileVersion(q.productId, q.filename);
  await db.transaction(async (tx) => {
    await tx.insert(productFiles).values({
      id,
      productId: q.productId,
      r2Key: key,
      filename: q.filename,
      size,
      mime: checked.mime,
      version,
    });
    await audit(tx, ctx, {
      action: "product.file_upload",
      entity: "product",
      entityId: q.productId,
      diff: { file: q.filename, version, size },
    });
  });
  return NextResponse.json({ id, filename: q.filename, version, size, mime: checked.mime });
}
