import { NextRequest, NextResponse } from 'next/server';
import { cookies, headers } from 'next/headers';
import { tenantSlugFromHostname } from '@/lib/tenant-slug-from-hostname';

const API_URL = process.env.TENANT_API_URL || 'http://localhost:4002';
const TOKEN_COOKIE = 'auth_token';
const SLUG_COOKIE = 'tenant_slug';
const isProd = process.env.NODE_ENV === 'production';

async function resolveSlug(bodySlug?: string): Promise<string | null> {
  const h = await headers();
  const forwardedHost = h.get('x-forwarded-host') ?? h.get('host') ?? '';
  const hostname = forwardedHost.split(':')[0] ?? '';
  const fromHost = tenantSlugFromHostname(hostname);
  if (fromHost) return fromHost;
  return bodySlug ?? null;
}

export async function POST(req: NextRequest) {
  const body = await req.json().catch(() => ({}));
  const { slug, ...credentials } = body as { slug?: string; email?: string; password?: string };

  const tenantSlug = await resolveSlug(slug);
  if (!tenantSlug) {
    return NextResponse.json(
      { success: false, message: 'Tenant could not be resolved' },
      { status: 400 },
    );
  }

  const upstream = await fetch(`${API_URL}/api/auth/login`, {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      'x-tenant-slug': tenantSlug,
    },
    body: JSON.stringify(credentials),
    cache: 'no-store',
  });

  const data = await upstream.json().catch(() => ({}));

  if (!upstream.ok || !data?.success) {
    return NextResponse.json(data, { status: upstream.status });
  }

  const token = data?.data?.token as string | undefined;
  const user = data?.data?.user;

  if (!token) {
    return NextResponse.json(
      { success: false, message: 'Login response missing token' },
      { status: 502 },
    );
  }

  const cookieStore = await cookies();
  cookieStore.set(TOKEN_COOKIE, token, {
    httpOnly: true,
    secure: isProd,
    sameSite: 'strict',
    path: '/',
    maxAge: 60 * 60 * 24 * 7,
  });
  cookieStore.set(SLUG_COOKIE, tenantSlug, {
    httpOnly: true,
    secure: isProd,
    sameSite: 'strict',
    path: '/',
    maxAge: 60 * 60 * 24 * 30,
  });

  // Capture the refresh token set by the backend and store it in a Next.js cookie.
  // Use getSetCookie() — Headers.get('set-cookie') collapses multiple cookies into
  // one comma-joined value, which can corrupt parsing if more than one is sent.
  const setCookies = upstream.headers.getSetCookie?.() ?? [];
  const refreshCookie = setCookies.find((c) => /(?:^|;\s*)refreshToken=/.test(c));
  if (refreshCookie) {
    const match = refreshCookie.match(/refreshToken=([^;]+)/);
    if (match) {
      cookieStore.set('refresh_token', match[1], {
        httpOnly: true,
        secure: isProd,
        sameSite: 'strict',
        path: '/',
        maxAge: 60 * 60 * 24 * 7,
      });
    }
  }

  return NextResponse.json({
    success: true,
    message: data.message,
    data: { user },
  });
}

export const dynamic = 'force-dynamic';
