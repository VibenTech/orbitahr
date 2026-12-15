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

/** Renews the sign-in once and opens the same address again; if that doesn't help, goes to the login page. */
const RENEW_AND_REOPEN = `<!doctype html><meta charset="utf-8"><title>Opening…</title>
<p style="font:15px system-ui;padding:2rem">Opening…</p>
<script>
(async () => {
  const key = "reopened:" + location.pathname;
  const tried = Date.now() - Number(sessionStorage.getItem(key)) < 10000;
  const ok = !tried && (await fetch("/api/auth/refresh", { method: "POST" }).then((r) => r.ok, () => false));
  if (ok) { sessionStorage.setItem(key, Date.now()); location.reload(); }
  else { sessionStorage.removeItem(key); location.replace("/login"); }
})();
</script>`;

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
    const isTimeout = err instanceof Error && (err.name === "TimeoutError" || err.name === "AbortError");
    return Response.json(
      { success: false, message: isTimeout ? "API request timed out" : "Unable to reach the backend service" },
      { status: isTimeout ? 504 : 502 },
    );
  }

  // A file opened from a plain link can't renew an expired sign-in the way apiRequest does.
  if (upstream.status === 401 && req.method === "GET" && req.headers.get("sec-fetch-mode") === "navigate") {
    return new Response(RENEW_AND_REOPEN, { status: 401, headers: { "content-type": "text/html; charset=utf-8", "cache-control": "no-store" } });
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
