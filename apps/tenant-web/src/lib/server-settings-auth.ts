import { cookies } from "next/headers";
import { getTenantSlugForRequest } from "./tenant-slug-for-request";

/** Verify the session with tenant-api before running a local administrative handler. */
export async function requireSettingsPermission(action: "view" | "edit"): Promise<Response | null> {
  const token = (await cookies()).get("auth_token")?.value;
  const slug = await getTenantSlugForRequest();
  if (!token || !slug) {
    return Response.json({ success: false, message: "Authentication required" }, { status: 401 });
  }
  try {
    const upstream = await fetch(`${process.env.TENANT_API_URL || "http://localhost:4002"}/api/auth/profile`, {
      headers: { authorization: `Bearer ${token}`, "x-tenant-slug": slug },
      cache: "no-store",
      signal: AbortSignal.timeout(15_000),
    });
    if (!upstream.ok) {
      return Response.json({ success: false, message: "Unable to authorize request" }, { status: upstream.status });
    }
    const result = await upstream.json();
    const user = result?.success ? result.data : null;
    if (!user || (!user.isSuperAdmin && !user.permissions?.includes(`settings:${action}`))) {
      return Response.json({ success: false, message: "Insufficient permissions" }, { status: 403 });
    }
    return null;
  } catch {
    return Response.json({ success: false, message: "Unable to reach auth service" }, { status: 502 });
  }
}
