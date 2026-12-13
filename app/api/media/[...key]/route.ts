import { getObject } from "@/lib/storage/r2";

/**
 * Public images uploaded in admin (bag-content previews, OG images, testimonial photos).
 * Only keys under public/ are reachable, and only images are served. Keys are random UUIDs and
 * never reused, so responses are cached for a year (Nginx can cache them too, Phase 7).
 */
const IMAGE_MIME = /^image\/(png|jpeg|webp)$/;
const SAFE_KEY = /^(product|content)\/[0-9a-f-]{36}\.(png|jpe?g|webp)$/;

export async function GET(_request: Request, ctx: RouteContext<"/api/media/[...key]">) {
  const { key } = await ctx.params;
  const path = key.join("/");
  if (!SAFE_KEY.test(path)) return new Response(null, { status: 404 });
  const object = await getObject(`public/${path}`);
  if (!object || !IMAGE_MIME.test(object.contentType)) return new Response(null, { status: 404 });
  return new Response(object.body, {
    headers: {
      "Content-Type": object.contentType,
      ...(object.length ? { "Content-Length": String(object.length) } : {}),
      "Cache-Control": "public, max-age=31536000, immutable",
      "X-Content-Type-Options": "nosniff",
      "Content-Security-Policy": "default-src 'none'; sandbox",
    },
  });
}
