import { NextRequest, NextResponse } from 'next/server';
import { cookies } from 'next/headers';

const API_URL = process.env.PLATFORM_API_URL || 'http://localhost:4001';
const COOKIE_NAME = 'platform_token';

export async function POST(req: NextRequest) {
  const body = await req.text();

  const upstream = await fetch(`${API_URL}/api/platform/auth/login`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body,
    cache: 'no-store',
  });

  const data = await upstream.json().catch(() => ({}));

  if (!upstream.ok) {
    return NextResponse.json(data, { status: upstream.status });
  }

  const token = data?.token as string | undefined;
  if (!token) {
    return NextResponse.json({ error: 'Login response missing token' }, { status: 502 });
  }

  (await cookies()).set(COOKIE_NAME, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'strict',
    path: '/',
    maxAge: 60 * 60 * 24,
  });

  return NextResponse.json({ admin: data.admin });
}

export const dynamic = 'force-dynamic';
