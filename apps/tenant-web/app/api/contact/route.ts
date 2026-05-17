import { NextRequest, NextResponse } from 'next/server';

const PLATFORM_API_URL = process.env.PLATFORM_API_URL || 'http://localhost:4001';

export async function POST(req: NextRequest) {
  const body = await req.json().catch(() => null);
  if (!body) {
    return NextResponse.json({ success: false, message: 'Invalid request body' }, { status: 400 });
  }

  const resp = await fetch(`${PLATFORM_API_URL}/api/public/contact`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  }).catch(() => null);

  if (!resp) {
    return NextResponse.json({ success: false, message: 'Service unavailable' }, { status: 503 });
  }

  const data = await resp.json().catch(() => ({ success: false }));
  return NextResponse.json(data, { status: resp.status });
}
