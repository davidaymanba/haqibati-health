// No "server-only" here: scripts/upload-product-file.ts runs it in plain Node. `env` still
// throws if this is ever bundled for the browser.
import {
  CreateBucketCommand,
  DeleteObjectCommand,
  GetObjectCommand,
  HeadBucketCommand,
  PutObjectCommand,
  S3Client,
} from "@aws-sdk/client-s3";
import { Upload } from "@aws-sdk/lib-storage";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";

import { env } from "@/lib/env";

/**
 * Cloudflare R2 (S3 API), private bucket (§7.3). Nothing is public: files are read only through
 * short-lived presigned URLs issued by the download route. R2_ENDPOINT points the same code at
 * the local RustFS container in tests.
 */

export const PRESIGN_SECONDS = 5 * 60;

let client: S3Client | undefined;

function config() {
  const missing = (
    [
      ["R2_ACCESS_KEY_ID", env.R2_ACCESS_KEY_ID],
      ["R2_SECRET_ACCESS_KEY", env.R2_SECRET_ACCESS_KEY],
      ["R2_BUCKET", env.R2_BUCKET],
    ] as const
  )
    .filter(([, v]) => !v)
    .map(([k]): string => k);
  if (!env.R2_ENDPOINT && !env.R2_ACCOUNT_ID) missing.push("R2_ACCOUNT_ID");
  if (missing.length > 0) throw new Error(`R2 is not configured: set ${missing.join(", ")}.`);
  return {
    bucket: env.R2_BUCKET!,
    endpoint: env.R2_ENDPOINT ?? `https://${env.R2_ACCOUNT_ID}.r2.cloudflarestorage.com`,
  };
}

function s3(): S3Client {
  if (!client) {
    const { endpoint } = config();
    client = new S3Client({
      region: env.R2_ENDPOINT ? "us-east-1" : "auto", // R2 uses "auto"; local S3 servers need a real name
      endpoint,
      forcePathStyle: Boolean(env.R2_ENDPOINT), // local S3 servers need path-style URLs
      credentials: {
        accessKeyId: env.R2_ACCESS_KEY_ID!,
        secretAccessKey: env.R2_SECRET_ACCESS_KEY!,
      },
    });
  }
  return client;
}

export async function putObject(key: string, body: Uint8Array, contentType: string): Promise<void> {
  await s3().send(
    new PutObjectCommand({
      Bucket: config().bucket,
      Key: key,
      Body: body,
      ContentType: contentType,
    }),
  );
}

export async function deleteObject(key: string): Promise<void> {
  await s3().send(new DeleteObjectCommand({ Bucket: config().bucket, Key: key }));
}

/** RFC 6266 attachment header with a UTF-8 filename (Arabic names survive). */
export function contentDisposition(filename: string): string {
  const ascii = filename.replace(/[^\x20-\x7e]/g, "_").replace(/["\\]/g, "_");
  return `attachment; filename="${ascii}"; filename*=UTF-8''${encodeURIComponent(filename)}`;
}

export async function presignDownload(key: string, filename: string): Promise<string> {
  return getSignedUrl(
    s3(),
    new GetObjectCommand({
      Bucket: config().bucket,
      Key: key,
      ResponseContentDisposition: contentDisposition(filename),
    }),
    { expiresIn: PRESIGN_SECONDS },
  );
}

/** Creates the bucket if it is missing. Local/test only: the real R2 bucket is made in the dashboard. */
export async function ensureBucket(): Promise<void> {
  const { bucket } = config();
  try {
    await s3().send(new HeadBucketCommand({ Bucket: bucket }));
  } catch {
    await s3().send(new CreateBucketCommand({ Bucket: bucket }));
  }
}

/** Streams a body to the bucket as a multipart upload (admin uploads up to 500 MB, never buffered whole). */
export async function uploadStream(
  key: string,
  body: ReadableStream<Uint8Array>,
  contentType: string,
): Promise<void> {
  const { bucket } = config();
  await new Upload({
    client: s3(),
    params: { Bucket: bucket, Key: key, Body: body, ContentType: contentType },
    queueSize: 2,
    partSize: 8 * 1024 * 1024,
  }).done();
}

/** Reads an object (public images served by /api/media). Null when it does not exist. */
export async function getObject(key: string) {
  const { bucket } = config();
  try {
    const res = await s3().send(new GetObjectCommand({ Bucket: bucket, Key: key }));
    if (!res.Body) return null;
    return {
      body: res.Body.transformToWebStream(),
      contentType: res.ContentType ?? "application/octet-stream",
      length: res.ContentLength,
      etag: res.ETag,
    };
  } catch (error) {
    if ((error as { name?: string }).name === "NoSuchKey") return null;
    throw error;
  }
}
