import { NextRequest } from 'next/server';
import { cookies } from 'next/headers';
import { getTenantSlugForRequest } from '@/lib/tenant-slug-for-request';

const API_URL = process.env.TENANT_API_URL || 'http://localhost:4002';

export async function GET(req: NextRequest) {
  const upstreamUrl = `${API_URL}/api/notifications/stream`;

  const upstreamHeaders = new Headers();
  upstreamHeaders.set('accept', 'text/event-stream');

  const slug = await getTenantSlugForRequest();
  if (slug) upstreamHeaders.set('x-tenant-slug', slug);

  const token = (await cookies()).get('auth_token')?.value;
  if (!token) {
    return new Response('data: {"error":"unauthorized"}\n\n', {
      status: 401,
      headers: { 'Content-Type': 'text/event-stream' },
    });
  }
  upstreamHeaders.set('authorization', `Bearer ${token}`);

  let upstream: Response;
  try {
    upstream = await fetch(upstreamUrl, {
      method: 'GET',
      headers: upstreamHeaders,
      cache: 'no-store',
      // req.signal aborts the upstream fetch when the browser closes the EventSource
      signal: req.signal,
    });
  } catch {
    return new Response('data: {"error":"stream unavailable"}\n\n', {
      status: 200,
      headers: {
        'Content-Type': 'text/event-stream',
        'Cache-Control': 'no-cache',
      },
    });
  }

  return new Response(upstream.body, {
    status: upstream.status,
    headers: {
      'Content-Type': 'text/event-stream',
      'Cache-Control': 'no-cache, no-transform',
      'X-Accel-Buffering': 'no',
    },
  });
}

export const dynamic = 'force-dynamic';
