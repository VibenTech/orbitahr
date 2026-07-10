import { NextRequest, NextResponse } from "next/server";
import { cookies } from "next/headers";
import { getTenantSlugForRequest } from "@/lib/tenant-slug-for-request";

const API_URL = process.env.TENANT_API_URL || "http://localhost:4002";
const TOKEN_COOKIE = "auth_token";
const isProd = process.env.NODE_ENV === "production";

// Workspace switching returns a NEW access token scoped to the target
// workspace — it must replace the httpOnly cookie, which only this BFF
// route can do (the generic [...path] proxy strips Set-Cookie).
export async function POST(req: NextRequest) {
  const body = await req.json().catch(() => ({}));
  const workspaceId = typeof body?.workspaceId === "string" ? body.workspaceId : "";
  if (!workspaceId) {
    return NextResponse.json(
      { success: false, message: "workspaceId is required" },
      { status: 400 },
    );
  }

  const cookieStore = await cookies();
  const token = cookieStore.get(TOKEN_COOKIE)?.value;
  const slug = await getTenantSlugForRequest();
  if (!token || !slug) {
    return NextResponse.json({ success: false, message: "Not authenticated" }, { status: 401 });
  }

  const upstream = await fetch(`${API_URL}/api/auth/switch-workspace`, {
    method: "POST",
    headers: {
      "content-type": "application/json",
      "x-tenant-slug": slug,
      authorization: `Bearer ${token}`,
    },
    body: JSON.stringify({ workspaceId }),
    cache: "no-store",
  });

  const data = await upstream.json().catch(() => ({}));
  if (!upstream.ok || !data?.success) {
    return NextResponse.json(data, { status: upstream.status });
  }

  const newToken = data?.data?.token as string | undefined;
  const user = data?.data?.user;
  if (!newToken) {
    return NextResponse.json(
      { success: false, message: "Switch response missing token" },
      { status: 502 },
    );
  }

  cookieStore.set(TOKEN_COOKIE, newToken, {
    httpOnly: true,
    secure: isProd,
    sameSite: "strict",
    path: "/",
    maxAge: 60 * 60 * 24 * 7,
  });

  return NextResponse.json({ success: true, message: data.message, data: { user } });
}

export const dynamic = "force-dynamic";
