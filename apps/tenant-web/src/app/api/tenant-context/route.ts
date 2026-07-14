import type { NextRequest } from "next/server";
import { NextResponse } from "next/server";
import { formatTenantSlugForDisplay } from "@/lib/tenant-display-name";
import { getTenantSlugForRequest } from "@/lib/tenant-slug-for-request";

/**
 * Public base URL for Career API snippets (tenant-web `/api/public/jobs/*` proxy),
 * resolved at request time — no NEXT_PUBLIC bake-in.
 */
function resolveJobApiPublicBase(request: NextRequest): string {
  const envBase = process.env.TENANT_JOB_API_PUBLIC_BASE?.trim();
  if (envBase) return envBase.replace(/\/+$/, "");

  const forwardedHost = request.headers.get("x-forwarded-host")?.split(",")[0]?.trim();
  const forwardedProto = request.headers.get("x-forwarded-proto")?.split(",")[0]?.trim();
  if (forwardedHost) {
    const proto = forwardedProto || "https";
    return `${proto}://${forwardedHost}`.replace(/\/+$/, "");
  }

  return request.nextUrl.origin.replace(/\/+$/, "");
}

export async function GET(request: NextRequest) {
  const slug = await getTenantSlugForRequest();
  return NextResponse.json({
    slug,
    displayName: slug ? formatTenantSlugForDisplay(slug) : null,
    jobApiPublicBaseUrl: resolveJobApiPublicBase(request),
  });
}

export const dynamic = "force-dynamic";
