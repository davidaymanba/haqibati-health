import { headers } from "next/headers";
import { z } from "zod";

import { getPathname } from "@/i18n/navigation";
import { routing } from "@/i18n/routing";
import { auth } from "@/lib/auth/auth";
import { consumeGrant } from "@/lib/commerce/grants";
import { clientIp, rateLimit } from "@/lib/rate-limit";
import { absoluteUrl } from "@/lib/seo/urls";
import { presignDownload } from "@/lib/storage/r2";

/**
 * GET /api/download/{grantId}?lang=ar (§7.3): checks the grant, uses one download, then
 * redirects to a presigned R2 URL valid for 5 minutes. Errors go back to the downloads page
 * with a reason, so the customer sees a translated message.
 */
export async function GET(request: Request, ctx: RouteContext<"/api/download/[grantId]">) {
  const params = new URL(request.url).searchParams;
  const locale = routing.locales.find((l) => l === params.get("lang")) ?? routing.defaultLocale;
  const back = (reason?: string) =>
    Response.redirect(
      absoluteUrl(
        getPathname({
          href: reason ? `/account/downloads?error=${reason}` : "/account/downloads",
          locale,
        }),
      ),
      303,
    );

  const { grantId } = await ctx.params;
  if (!z.uuid().safeParse(grantId).success) return back("notFound");

  const requestHeaders = await headers();
  const session = await auth.api.getSession({ headers: requestHeaders });
  if (!session) {
    const next = encodeURIComponent("/account/downloads");
    return Response.redirect(
      absoluteUrl(`${getPathname({ href: "/auth/sign-in", locale })}?next=${next}`),
      303,
    );
  }
  if (
    !(
      await rateLimit(`download:${session.user.id}:${clientIp(requestHeaders)}`, {
        limit: 30,
        windowMs: 60 * 60 * 1000,
      })
    ).ok
  ) {
    return back("rateLimited");
  }

  const result = await consumeGrant(grantId, session.user.id);
  if (!result.ok) return back(result.error);
  const url = await presignDownload(result.r2Key, result.filename);
  return new Response(null, {
    status: 302,
    headers: { Location: url, "Cache-Control": "no-store", "Referrer-Policy": "no-referrer" },
  });
}
