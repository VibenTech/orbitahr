import { NextRequest } from 'next/server';

const TENANT_API_URL = process.env.TENANT_API_URL || 'http://localhost:4002';
const APPLY_SECRET = process.env.ORBITAHR_PUBLIC_JOBS_APPLY_SECRET;
const TENANT_SLUG_PATTERN = /^[a-z0-9](?:[a-z0-9-]{1,61}[a-z0-9])$/;
const ALLOWED_METHODS = new Set(['GET', 'HEAD', 'POST', 'OPTIONS']);
const HOP_BY_HOP_HEADERS = new Set([
  'connection', 'keep-alive', 'proxy-authenticate', 'proxy-authorization',
  'te', 'trailers', 'transfer-encoding', 'upgrade', 'host', 'content-length',
]);

async function proxyPublicJobs(
  req: NextRequest,
  ctx: { params: Promise<{ path: string[] }> },
): Promise<Response> {
  if (!ALLOWED_METHODS.has(req.method)) {
    return Response.json({ success: false, message: 'Method not allowed' }, { status: 405 });
  }

  const tenantSlug = new URL(req.url).searchParams.get('tenant') || 'orbitahr';
  if (!TENANT_SLUG_PATTERN.test(tenantSlug)) {
    return Response.json({ success: false, message: 'Invalid tenant slug' }, { status: 400 });
  }

  const { path } = await ctx.params;
  const upstreamUrl = new URL(`/api/public/jobs/${path.map(encodeURIComponent).join('/')}`, TENANT_API_URL);
  const incomingUrl = new URL(req.url);
  incomingUrl.searchParams.forEach((value, key) => {
    if (key !== 'tenant') upstreamUrl.searchParams.append(key, value);
  });

  const headers = new Headers();
  for (const name of ['accept', 'content-type', 'x-request-id']) {
    const value = req.headers.get(name);
    if (value) headers.set(name, value);
  }
  headers.set('x-tenant-slug', tenantSlug);
  if (req.method === 'POST' && APPLY_SECRET) {
    headers.set('x-job-board-apply-secret', APPLY_SECRET);
  }

  const init: RequestInit = {
    method: req.method,
    headers,
    redirect: 'manual',
    cache: 'no-store',
    signal: AbortSignal.timeout(15_000),
  };
  if (req.method !== 'GET' && req.method !== 'HEAD' && req.method !== 'OPTIONS') {
    init.body = req.body;
    (init as RequestInit & { duplex: string }).duplex = 'half';
  }

  let upstream: Response;
  try {
    upstream = await fetch(upstreamUrl, init);
  } catch (error: unknown) {
    const timedOut = error instanceof Error && error.name === 'TimeoutError';
    return Response.json(
      {
        success: false,
        message: timedOut
          ? 'Tenant API request timed out.'
          : 'Unable to reach the tenant API.',
      },
      { status: timedOut ? 504 : 502 },
    );
  }

  const responseHeaders = new Headers();
  upstream.headers.forEach((value, name) => {
    if (!HOP_BY_HOP_HEADERS.has(name.toLowerCase()) && name.toLowerCase() !== 'set-cookie') {
      responseHeaders.set(name, value);
    }
  });
  return new Response(upstream.body, {
    status: upstream.status,
    statusText: upstream.statusText,
    headers: responseHeaders,
  });
}

export const GET = proxyPublicJobs;
export const HEAD = proxyPublicJobs;
export const POST = proxyPublicJobs;
export const OPTIONS = proxyPublicJobs;
export const dynamic = 'force-dynamic';
