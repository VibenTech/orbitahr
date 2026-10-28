import { NextRequest, NextResponse } from "next/server";

const TOKEN_COOKIE = "auth_token";

/**
 * Route guard. The BFF login route sets the httpOnly `auth_token` cookie, so
 * its presence is the signal that a session exists:
 * - no cookie + protected page  → redirect to /login (with ?next= return path)
 * - cookie present + /login     → redirect to the dashboard
 *
 * Token validity is still enforced by tenant-api on every request; the API
 * client silently refreshes on 401 and falls back to redirectToLogin().
 */
export function proxy(req: NextRequest) {
  const { pathname, search } = req.nextUrl;
  const hasSession = Boolean(req.cookies.get(TOKEN_COOKIE)?.value);
  const isLoginPage = pathname === "/login" || pathname.startsWith("/login/");
  const isPublicPage = ["/showcase", "/forgot-password", "/reset-password"].includes(pathname);

  if (!hasSession && !isLoginPage && !isPublicPage) {
    const loginUrl = new URL("/login", req.url);
    const returnTo = `${pathname}${search}`;
    if (returnTo !== "/") loginUrl.searchParams.set("next", returnTo);
    return NextResponse.redirect(loginUrl);
  }

  if (hasSession && isLoginPage) {
    return NextResponse.redirect(new URL("/", req.url));
  }

  return NextResponse.next();
}

export const config = {
  // Everything except the BFF/API routes, Next internals, and static assets.
  matcher: ["/((?!api|_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico|txt|xml|json)$).*)"],
};
