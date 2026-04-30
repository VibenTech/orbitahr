import { NextResponse } from 'next/server';
import { cookies } from 'next/headers';

const API_URL = process.env.PLATFORM_API_URL || 'http://localhost:4001';

export async function GET() {
  const token = (await cookies()).get('platform_token')?.value;
  if (!token) return NextResponse.json({ admin: null }, { status: 401 });

  const upstream = await fetch(`${API_URL}/api/platform/auth/me`, {
    headers: { authorization: `Bearer ${token}` },
    cache: 'no-store',
  });

  const data = await upstream.json().catch(() => ({}));
  return NextResponse.json(data, { status: upstream.status });
}

export const dynamic = 'force-dynamic';
