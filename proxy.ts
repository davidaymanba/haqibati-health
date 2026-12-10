import { getSessionCookie } from "better-auth/cookies";
import createMiddleware from "next-intl/middleware";
import { type NextRequest, NextResponse } from "next/server";

import { routing } from "./i18n/routing";

const intl = createMiddleware(routing);

/** Admin pages reachable without a session cookie. */
const ADMIN_PUBLIC = ["/admin/login", "/admin/2fa"];

export default function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;

  if (pathname === "/admin" || pathname.startsWith("/admin/")) {
    // Optimistic check only (cookie present). Role, 2FA and expiry are verified
    // server-side by requireStaff() in every admin page and assertStaff() in every action.
    const isPublic = ADMIN_PUBLIC.includes(pathname);
    if (!isPublic && !getSessionCookie(request)) {
      return NextResponse.redirect(new URL("/admin/login", request.url));
    }
    return NextResponse.next();
  }

  return intl(request);
}

export const config = {
  // Skip API routes, Next internals, and files with an extension.
  matcher: "/((?!api|_next|_vercel|.*\\..*).*)",
};
