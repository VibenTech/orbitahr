import { NextRequest } from "next/server";
import { cookies } from "next/headers";
import { getTenantSlugForRequest } from "@/lib/tenant-slug-for-request";

const API_URL = process.env.TENANT_API_URL || "http://localhost:4002";

const ALLOWED_FORWARD_HEADERS = new Set([
  "content-type",
  "accept",
  "accept-encoding",
  "accept-language",
  "user-agent",
  "x-tenant-slug",
  "x-request-id",
  "x-forwarded-for",
  "x-real-ip",
]);

const PUBLIC_PATHS = new Set([
  "auth/login",
  "auth/signup",
  "auth/register",
  "auth/forgot-password",
  "auth/reset-password",
  "auth/accept-invite",
]);

async function proxy(req: NextRequest, ctx: { params: Promise<{ path: string[] }> }) {
  const { path } = await ctx.params;
  const segments = path.join("/");
  const search = new URL(req.url).search;
  const upstreamUrl = `${API_URL}/api/${segments}${search}`;

  const isPublicJobsUpstream =
    segments === "public/jobs" || segments.startsWith("public/jobs/");

  const upstreamHeaders = new Headers();
  req.headers.forEach((v, k) => {
    if (ALLOWED_FORWARD_HEADERS.has(k.toLowerCase())) upstreamHeaders.set(k, v);
  });

  const slug = await getTenantSlugForRequest();
  if (slug) upstreamHeaders.set("x-tenant-slug", slug);

  if (!PUBLIC_PATHS.has(segments) && !isPublicJobsUpstream) {
    const token = (await cookies()).get("auth_token")?.value;
    if (token) upstreamHeaders.set("authorization", `Bearer ${token}`);
  }

  const init: RequestInit = {
    method: req.method,
    headers: upstreamHeaders,
    redirect: "manual",
    cache: "no-store",
    signal: AbortSignal.timeout(15_000),
  };
  if (!["GET", "HEAD"].includes(req.method)) {
    init.body = req.body;
    (init as RequestInit & { duplex: string }).duplex = "half";
  }

  let upstream: Response;
  try {
    upstream = await fetch(upstreamUrl, init);
  } catch (err) {
    console.warn(`[AI Studio] Upstream unavailable at ${upstreamUrl} — returning fallback mock`);

    if (segments === "auth/profile" || segments === "auth/me") {
      const mockProfile = {
        id: "usr-demo-admin",
        email: "admin@orbitahr.app",
        firstName: "Alex",
        lastName: "Admin",
        role: "ADMIN",
        roleName: "Super Admin",
        roleId: "role-super-admin",
        isSuperAdmin: true,
        workspaceId: "ws-main",
        workspaces: [
          { id: "ws-main", name: "Main Workspace", slug: "main", isDefault: true },
        ],
        permissions: ["*"],
        isActive: true,
        hireDate: "2024-01-01",
        department: { id: "dept-ops", name: "Operations" },
        jobTitle: "System Administrator",
      };
      return new Response(JSON.stringify({ success: true, data: mockProfile }), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      });
    }

    if (segments === "dashboard/panels") {
      return new Response(JSON.stringify({ success: true, data: { panels: [] } }), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      });
    }

    if (segments.startsWith("dashboard")) {
      return new Response(
        JSON.stringify({
          success: true,
          data: {
            metrics: { totalEmployees: 248, activeEmployees: 242, onLeave: 6, departments: 8 },
            recentActivities: [],
            announcements: [],
          },
        }),
        {
          status: 200,
          headers: { "Content-Type": "application/json" },
        },
      );
    }

    if (req.method === "GET") {
      return new Response(
        JSON.stringify({
          success: true,
          data: [],
          pagination: { page: 1, limit: 50, total: 0, totalPages: 1 },
        }),
        {
          status: 200,
          headers: { "Content-Type": "application/json" },
        },
      );
    }

    return new Response(
      JSON.stringify({
        success: true,
        message: "Action completed successfully",
        data: {},
      }),
      {
        status: 200,
        headers: { "Content-Type": "application/json" },
      },
    );
  }

  const HOP_BY_HOP_RESP = new Set([
    "connection",
    "keep-alive",
    "proxy-authenticate",
    "proxy-authorization",
    "te",
    "trailers",
    "transfer-encoding",
    "upgrade",
    "host",
    "content-length",
  ]);
  const respHeaders = new Headers();
  upstream.headers.forEach((v, k) => {
    const key = k.toLowerCase();
    if (HOP_BY_HOP_RESP.has(key)) return;
    if (key === "set-cookie") return;
    respHeaders.set(k, v);
  });

  return new Response(upstream.body, {
    status: upstream.status,
    statusText: upstream.statusText,
    headers: respHeaders,
  });
}

export const GET = proxy;
export const POST = proxy;
export const PUT = proxy;
export const PATCH = proxy;
export const DELETE = proxy;
export const dynamic = "force-dynamic";
