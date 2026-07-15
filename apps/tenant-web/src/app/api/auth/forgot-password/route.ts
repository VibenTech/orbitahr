import { NextRequest, NextResponse } from "next/server";
import { headers } from "next/headers";
import { tenantSlugFromHostname } from "@/lib/tenant-slug-from-hostname";

// Dedicated BFF route (mirrors /api/auth/login): resolves the tenant slug from
// the subdomain in production, or the request body in local dev, and forwards
// it as X-Tenant-Slug. Needed because the caller is logged out, so there's no
// tenant_slug cookie yet for the generic [...path] proxy to read.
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
  const { slug, ...rest } = body as { slug?: string; email?: string };

  const tenantSlug = await resolveSlug(slug);
  if (!tenantSlug) {
    return NextResponse.json(
      { success: false, message: "Workspace could not be resolved" },
      { status: 400 },
    );
  }

  const upstream = await fetch(`${API_URL}/api/auth/forgot-password`, {
    method: "POST",
    headers: { "content-type": "application/json", "x-tenant-slug": tenantSlug },
    body: JSON.stringify(rest),
    cache: "no-store",
  });
  const data = await upstream.json().catch(() => ({}));
  return NextResponse.json(data, { status: upstream.status });
}

export const dynamic = "force-dynamic";
