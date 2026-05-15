import { NextResponse } from 'next/server';
import { cookies } from 'next/headers';

const API_URL = process.env.TENANT_API_URL || 'http://localhost:4002';
const TOKEN_COOKIE = 'auth_token';
const REFRESH_COOKIE = 'refresh_token';
const isProd = process.env.NODE_ENV === 'production';

export async function POST() {
  const cookieStore = await cookies();
  const refreshToken = cookieStore.get(REFRESH_COOKIE)?.value;
  const slug = cookieStore.get('tenant_slug')?.value;

  if (!refreshToken || !slug) {
    return NextResponse.json({ success: false, message: 'No refresh token' }, { status: 401 });
  }

  let upstream: Response;
  try {
    upstream = await fetch(`${API_URL}/api/auth/refresh`, {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        'x-tenant-slug': slug,
      },
      // Backend accepts refreshToken in body when no cookie is present
      body: JSON.stringify({ refreshToken }),
      cache: 'no-store',
    });
  } catch {
    return NextResponse.json({ success: false, message: 'Unable to reach auth service' }, { status: 502 });
  }

  const data = await upstream.json().catch(() => ({}));

  if (!upstream.ok || !data?.success) {
    cookieStore.delete(TOKEN_COOKIE);
    cookieStore.delete(REFRESH_COOKIE);
    return NextResponse.json({ success: false, message: 'Session expired, please log in again' }, { status: 401 });
  }

  const newToken = data?.data?.token as string | undefined;
  if (!newToken) {
    return NextResponse.json({ success: false, message: 'Invalid response from auth service' }, { status: 502 });
  }

  cookieStore.set(TOKEN_COOKIE, newToken, {
    httpOnly: true,
    secure: isProd,
    sameSite: 'strict',
    path: '/',
    maxAge: 60 * 60 * 24 * 7,
  });

  // Capture and store the rotated refresh token
  const setCookieHeader = upstream.headers.get('set-cookie');
  if (setCookieHeader) {
    const match = setCookieHeader.match(/refreshToken=([^;]+)/);
    if (match) {
      cookieStore.set(REFRESH_COOKIE, match[1], {
        httpOnly: true,
        secure: isProd,
        sameSite: 'strict',
        path: '/',
        maxAge: 60 * 60 * 24 * 7,
      });
    }
  }

  return NextResponse.json({ success: true, message: 'Token refreshed' });
}

export const dynamic = 'force-dynamic';
