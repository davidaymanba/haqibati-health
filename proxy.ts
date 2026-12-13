import { getSessionCookie } from "better-auth/cookies";
import createMiddleware from "next-intl/middleware";
import { type NextRequest, NextResponse } from "next/server";

import { routing } from "./i18n/routing";
import { resolveRedirect } from "./lib/redirects/match";
import { getRedirectTable, recordRedirectHit } from "./lib/redirects/store";

const intl = createMiddleware(routing);

/** Admin pages reachable without a session cookie. */
const ADMIN_PUBLIC = ["/admin/login", "/admin/2fa"];

const HAS_EXTENSION = /\.[^/]+$/;

export default async function proxy(request: NextRequest) {
  const { pathname, search } = request.nextUrl;

  if (pathname === "/admin" || pathname.startsWith("/admin/")) {
    // Optimistic check only (cookie present). Role, 2FA and expiry are verified
    // server-side by requireStaff() in every admin page and assertStaff() in every action.
    const path = pathname.replace(/\/+$/, "");
    const isPublic = ADMIN_PUBLIC.includes(path) || path.startsWith("/admin/invite/");
    if (!isPublic && !getSessionCookie(request)) {
      return NextResponse.redirect(new URL("/admin/login", request.url));
    }
    return NextResponse.next();
  }

  // 1. Legacy WordPress URLs (§9), before anything else so each takes a single hop.
  const hit = resolveRedirect(await getRedirectTable(), pathname, search);
  if (hit) {
    recordRedirectHit(hit.id);
    return NextResponse.redirect(new URL(hit.to, request.url), hit.code);
  }

  // 2. Trailing slashes (skipTrailingSlashRedirect is on so step 1 sees WordPress's "/x/").
  if (pathname.length > 1 && pathname.endsWith("/")) {
    // A plain URL: NextURL re-applies its own trailing-slash formatting when serialized.
    const url = new URL(request.url);
    url.pathname = pathname.replace(/\/+$/, "") || "/";
    return NextResponse.redirect(url, 308);
  }

  // 3. Files (public/, metadata files) that no redirect claimed: serve as-is.
  if (HAS_EXTENSION.test(pathname)) return NextResponse.next();

  return intl(request);
}

export const config = {
  // Everything but API routes and Next internals: legacy URLs may carry file extensions
  // (/index.php, /wp-content/…), so files are filtered in the function instead.
  matcher: "/((?!api|_next|_vercel).*)",
};
