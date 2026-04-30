import { NextRequest } from 'next/server';
import { cookies } from 'next/headers';

const API_URL = process.env.PLATFORM_API_URL || 'http://localhost:4001';

const HOP_BY_HOP = new Set([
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
    if (!HOP_BY_HOP.has(k.toLowerCase())) headers.set(k, v);
  });
  headers.delete('cookie');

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
  };
  if (!['GET', 'HEAD'].includes(req.method)) {
    init.body = req.body;
    (init as RequestInit & { duplex: string }).duplex = 'half';
  }

  const upstream = await fetch(upstreamUrl, init);

  const respHeaders = new Headers();
  upstream.headers.forEach((v, k) => {
    const key = k.toLowerCase();
    if (HOP_BY_HOP.has(key)) return;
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
