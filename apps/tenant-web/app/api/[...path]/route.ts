import { NextRequest } from 'next/server';
import { cookies, headers } from 'next/headers';

const API_URL = process.env.TENANT_API_URL || 'http://localhost:4002';

const HOP_BY_HOP = new Set([
  'connection', 'keep-alive', 'proxy-authenticate', 'proxy-authorization',
  'te', 'trailers', 'transfer-encoding', 'upgrade',
  'host', 'content-length',
]);

const PUBLIC_PATHS = new Set([
  'auth/login', 'auth/signup', 'auth/register', 'auth/forgot-password',
]);

async function resolveTenantSlug(): Promise<string | null> {
  const h = await headers();
  const forwardedHost = h.get('x-forwarded-host') ?? h.get('host') ?? '';
  const hostname = forwardedHost.split(':')[0] ?? '';
  const labels = hostname.split('.');
  if (labels.length >= 3) return labels[0] || null;

  const c = await cookies();
  return c.get('tenant_slug')?.value ?? null;
}

async function proxy(req: NextRequest, ctx: { params: Promise<{ path: string[] }> }) {
  const { path } = await ctx.params;
  const segments = path.join('/');
  const search = new URL(req.url).search;
  const upstreamUrl = `${API_URL}/api/${segments}${search}`;

  const upstreamHeaders = new Headers();
  req.headers.forEach((v, k) => {
    if (!HOP_BY_HOP.has(k.toLowerCase())) upstreamHeaders.set(k, v);
  });
  upstreamHeaders.delete('cookie');

  const slug = await resolveTenantSlug();
  if (slug) upstreamHeaders.set('x-tenant-slug', slug);

  if (!PUBLIC_PATHS.has(segments)) {
    const token = (await cookies()).get('auth_token')?.value;
    if (token) upstreamHeaders.set('authorization', `Bearer ${token}`);
  }

  const init: RequestInit = {
    method: req.method,
    headers: upstreamHeaders,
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
