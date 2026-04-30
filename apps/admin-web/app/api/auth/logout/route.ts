import { NextResponse } from 'next/server';
import { cookies } from 'next/headers';

export async function POST() {
  (await cookies()).delete('platform_token');
  return NextResponse.json({ success: true });
}

export const dynamic = 'force-dynamic';
