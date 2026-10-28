import { NextRequest, NextResponse } from "next/server";
import { cookies } from "next/headers";
import { getTenantSlugForRequest } from "@/lib/tenant-slug-for-request";

/** Exchange a platform-issued, short-lived impersonation token for the BFF cookie. */
export async function GET(req: NextRequest) {
  const token = req.nextUrl.searchParams.get("token");
  const slug = await getTenantSlugForRequest();
  if (!token || !slug) {
    return NextResponse.json({ success: false, message: "Invalid impersonation request" }, { status: 400 });
  }
  try {
    const upstream = await fetch(`${process.env.TENANT_API_URL || "http://localhost:4002"}/api/auth/verify-token`, {
      method: "POST",
      headers: { authorization: `Bearer ${token}`, "x-tenant-slug": slug },
      cache: "no-store",
      signal: AbortSignal.timeout(15_000),
    });
    const result = await upstream.json().catch(() => null);
    const payload = result?.success ? result.data : null;
    if (!upstream.ok || payload?.isImpersonated !== true || payload?.tenantSlug !== slug || !payload.workspaceId) {
      return NextResponse.json({ success: false, message: "Invalid impersonation token" }, { status: 401 });
    }
    const remaining = Math.floor(Number(payload.exp) - Date.now() / 1000);
    if (!Number.isFinite(remaining) || remaining <= 0) {
      return NextResponse.json({ success: false, message: "Impersonation token expired" }, { status: 401 });
    }
    const store = await cookies();
    const options = { httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "strict" as const, path: "/", maxAge: Math.min(remaining, 900) };
    store.set("auth_token", token, options);
    store.set("tenant_slug", slug, options);
    store.delete("refresh_token");
    const response = NextResponse.redirect(new URL("/", req.url));
    response.headers.set("Referrer-Policy", "no-referrer");
    response.headers.set("Cache-Control", "no-store");
    return response;
  } catch {
    return NextResponse.json({ success: false, message: "Unable to reach auth service" }, { status: 502 });
  }
}

export const dynamic = "force-dynamic";
