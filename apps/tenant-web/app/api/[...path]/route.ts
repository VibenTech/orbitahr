import { NextRequest } from 'next/server';
import { cookies } from 'next/headers';
import { getTenantSlugForRequest } from '@/lib/tenant-slug-for-request';

const API_URL = process.env.TENANT_API_URL || 'http://localhost:4002';

const ALLOWED_FORWARD_HEADERS = new Set([
  'content-type',
  'accept',
  'accept-encoding',
  'accept-language',
  'user-agent',
  'x-tenant-slug',
  'x-request-id',
  'x-forwarded-for',
  'x-real-ip',
]);

const PUBLIC_PATHS = new Set([
  'auth/login', 'auth/signup', 'auth/register', 'auth/forgot-password',
  'auth/reset-password', 'auth/accept-invite',
]);

async function proxy(req: NextRequest, ctx: { params: Promise<{ path: string[] }> }) {
  const { path } = await ctx.params;
  const segments = path.join('/');
  const search = new URL(req.url).search;
  const upstreamUrl = `${API_URL}/api/${segments}${search}`;

  const isPublicJobsUpstream =
    segments === 'public/jobs' || segments.startsWith('public/jobs/');

  const upstreamHeaders = new Headers();
  req.headers.forEach((v, k) => {
    if (ALLOWED_FORWARD_HEADERS.has(k.toLowerCase())) upstreamHeaders.set(k, v);
  });

  const slug = await getTenantSlugForRequest();
  if (slug) upstreamHeaders.set('x-tenant-slug', slug);

  if (!PUBLIC_PATHS.has(segments) && !isPublicJobsUpstream) {
    const token = (await cookies()).get('auth_token')?.value;
    if (token) upstreamHeaders.set('authorization', `Bearer ${token}`);
  }

  // SSE / streaming endpoints are long-lived — never apply a hard timeout to them.
  const isStream = segments.endsWith('/stream') || segments.includes('/stream/');
  const init: RequestInit = {
    method: req.method,
    headers: upstreamHeaders,
    redirect: 'manual',
    cache: 'no-store',
    ...(isStream ? {} : { signal: AbortSignal.timeout(15_000) }),
  };
  if (!['GET', 'HEAD'].includes(req.method)) {
    init.body = req.body;
    (init as RequestInit & { duplex: string }).duplex = 'half';
  }

  let upstream: Response;
  try {
    upstream = await fetch(upstreamUrl, init);
  } catch (err: any) {
    const isTimeout =
      err?.name === 'TimeoutError' ||
      err?.cause?.code === 'UND_ERR_HEADERS_TIMEOUT' ||
      err?.cause?.code === 'UND_ERR_CONNECT_TIMEOUT';
    const status = isTimeout ? 504 : 502;
    const message = isTimeout
      ? 'API request timed out. The backend service may be unavailable.'
      : 'Unable to reach the backend service.';
    return new Response(JSON.stringify({ success: false, message }), {
      status,
      headers: { 'Content-Type': 'application/json' },
    });
  }

  const HOP_BY_HOP_RESP = new Set([
    'connection', 'keep-alive', 'proxy-authenticate', 'proxy-authorization',
    'te', 'trailers', 'transfer-encoding', 'upgrade',
    'host', 'content-length',
  ]);
  const respHeaders = new Headers();
  upstream.headers.forEach((v, k) => {
    const key = k.toLowerCase();
    if (HOP_BY_HOP_RESP.has(key)) return;
    if (key === 'set-cookie') return;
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
export const dynamic = 'force-dynamic';
