import { NextRequest, NextResponse } from 'next/server';

export async function POST(request: NextRequest) {
  const body = await request.json().catch(() => null) as { token?: unknown } | null;
  if (typeof body?.token !== 'string' || !/^[a-f0-9]{64}$/.test(body.token)) return NextResponse.json({ message: 'Preview token is invalid' }, { status: 400 });
  const response = NextResponse.json({ ready: true });
  response.cookies.set('cms_preview', body.token, { httpOnly: true, secure: process.env.NODE_ENV === 'production', sameSite: 'lax', path: '/', maxAge: 600 });
  return response;
}

export async function DELETE() {
  const response = NextResponse.json({ cleared: true });
  response.cookies.set('cms_preview', '', { httpOnly: true, secure: process.env.NODE_ENV === 'production', sameSite: 'lax', path: '/', maxAge: 0 });
  return response;
}
