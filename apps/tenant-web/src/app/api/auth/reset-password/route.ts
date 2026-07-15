import { NextRequest, NextResponse } from "next/server";
import { headers } from "next/headers";
import { tenantSlugFromHostname } from "@/lib/tenant-slug-from-hostname";

// Dedicated BFF route (mirrors /api/auth/login): the reset link carries the
// tenant slug so a logged-out user's request reaches the right tenant DB. In
// production the slug comes from the subdomain instead.
const API_URL = process.env.TENANT_API_URL || "http://localhost:4002";

async function resolveSlug(bodySlug?: string): Promise<string | null> {
  const h = await headers();
  const forwardedHost = h.get("x-forwarded-host") ?? h.get("host") ?? "";
  const hostname = forwardedHost.split(":")[0] ?? "";
  const fromHost = tenantSlugFromHostname(hostname);
  if (fromHost) return fromHost;
  return bodySlug ?? null;
}

export async function POST(req: NextRequest) {
  const body = await req.json().catch(() => ({}));
  const { slug, ...rest } = body as { slug?: string; token?: string; newPassword?: string };

  const tenantSlug = await resolveSlug(slug);
  if (!tenantSlug) {
    return NextResponse.json(
      { success: false, message: "Workspace could not be resolved" },
      { status: 400 },
    );
  }

  const upstream = await fetch(`${API_URL}/api/auth/reset-password`, {
    method: "POST",
    headers: { "content-type": "application/json", "x-tenant-slug": tenantSlug },
    body: JSON.stringify(rest),
    cache: "no-store",
  });
  const data = await upstream.json().catch(() => ({}));
  return NextResponse.json(data, { status: upstream.status });
}

export const dynamic = "force-dynamic";
