import { NextResponse } from 'next/server';
import { cookies } from 'next/headers';

const API_URL = process.env.TENANT_API_URL || 'http://localhost:4002';

export async function POST() {
  const cookieStore = await cookies();
  const token = cookieStore.get('auth_token')?.value;
  const slug = cookieStore.get('tenant_slug')?.value;

  if (token && slug) {
    await fetch(`${API_URL}/api/auth/logout`, {
      method: 'POST',
      headers: {
        authorization: `Bearer ${token}`,
        'x-tenant-slug': slug,
      },
      cache: 'no-store',
    }).catch(() => null);
  }

  cookieStore.delete('auth_token');
  cookieStore.delete('refresh_token');
  cookieStore.delete('tenant_slug');
  return NextResponse.json({ success: true });
}

export const dynamic = 'force-dynamic';
