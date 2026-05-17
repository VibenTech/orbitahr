import { NextRequest } from 'next/server';
import { cookies } from 'next/headers';

const API_URL = process.env.PLATFORM_API_URL || 'http://localhost:4001';

const ALLOWED_FORWARD_HEADERS = new Set([
  'content-type',
  'accept',
  'accept-encoding',
  'accept-language',
  'user-agent',
  'x-request-id',
  'x-forwarded-for',
  'x-real-ip',
]);

const HOP_BY_HOP_RESP = new Set([
  'connection', 'keep-alive', 'proxy-authenticate', 'proxy-authorization',
  'te', 'trailers', 'transfer-encoding', 'upgrade',
  'host', 'content-length',
]);

async function proxy(req: NextRequest, ctx: { params: Promise<{ path: string[] }> }) {
  const { path } = await ctx.params;
  const segments = path.join('/');
  const search = new URL(req.url).search;
  const upstreamUrl = `${API_URL}/api/${segments}${search}`;

  const headers = new Headers();
  req.headers.forEach((v, k) => {
    if (ALLOWED_FORWARD_HEADERS.has(k.toLowerCase())) headers.set(k, v);
  });

  const isPublic = segments.startsWith('public/') || segments.startsWith('public');
  if (!isPublic) {
    const token = (await cookies()).get('platform_token')?.value;
    if (token) headers.set('authorization', `Bearer ${token}`);
  }

  const init: RequestInit = {
    method: req.method,
    headers,
    redirect: 'manual',
    cache: 'no-store',
    signal: AbortSignal.timeout(15_000),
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
